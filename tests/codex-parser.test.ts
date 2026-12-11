import { describe, expect, it } from "vitest";
import { MAX_SESSION_BYTES, parseCodexSession } from "../lib/codex-parser";

const time = "2026-12-10T19:07:04.001Z";
const record = (type: string, payload: Record<string, unknown>) => JSON.stringify({ timestamp: time, type, payload });
const item = (type: string, payload: Record<string, unknown> = {}) => record("response_item", { type, ...payload });
const event = (type: string, payload: Record<string, unknown> = {}) => record("event_msg", { type, ...payload });
const prompt = (text: string) => item("message", { role: "user", content: [{ type: "input_text", text }] });
const call = (name: string, call_id: string, args: Record<string, unknown>) =>
  item("function_call", { name, call_id, arguments: JSON.stringify(args) });
const result = (call_id: string, output: unknown) => item("function_call_output", { call_id, output });

describe("Codex JSONL parser", () => {
  it("deduplicates mirrored messages and skips private or unsupported records", () => {
    const text = [
      "\ufeff" + record("session_meta", { cwd: "private workspace", id: "recording" }),
      event("user_message", { message: "Build a reading list" }),
      prompt("Build a reading list"),
      item("reasoning", { encrypted_content: "encrypted", summary: ["internal summary"] }),
      item("message", { role: "developer", content: [{ type: "input_text", text: "internal instructions" }] }),
      item("message", { role: "system", content: [{ type: "input_text", text: "system instructions" }] }),
      item("message", { role: "assistant", phase: "commentary", content: [{ type: "output_text", text: "progress" }] }),
      event("user_message", { message: "<environment_context>private details</environment_context>" }),
      event("user_message", { message: "# Context from my IDE setup:\n\n## Open tabs:\n- private.ts" }),
      item("unrecognized", { message: "No known meaning" }),
      item("message", { role: "assistant", phase: "final_answer", content: [{ type: "output_text", text: "Added the reading list." }] }),
      event("task_complete", { last_agent_message: "Added the reading list." }),
      "{broken",
      "",
    ].join("\r\n");

    expect(parseCodexSession(text)).toEqual({
      events: [
        { id: "event-1", kind: "prompt", title: "Build a reading list", body: "Build a reading list", timestamp: time },
        { id: "event-2", kind: "completion", title: "Added the reading list.", body: "Added the reading list.", timestamp: time },
      ],
      malformedLines: 1,
    });
  });

  it("pairs classic command output and treats the recorded exit code as evidence", () => {
    const text = [
      call("functions.exec_command", "one", { cmd: "npm run test" }),
      result("one", "Chunk ID: example\nWall time: 0.1 seconds\nProcess exited with code 1\nOutput:\nTest failed\nOutput:\nsecond line"),
      call("functions.shell_command", "two", { command: "npm run test" }),
      result("two", "Exit code: 0\nOutput:\n1 test passed"),
      call("exec_command", "three", { cmd: "npm run test -- --help" }),
      result("three", "Exit code: 0\nOutput:\nExit code: 1"),
      call("exec_command", "missing", { cmd: "npm run build" }),
      result("unknown", "Process exited with code 1\nOutput:\nUnrelated output"),
    ].join("\n");

    expect(parseCodexSession(text).events).toMatchObject([
      { kind: "failure", title: "Exit 1 · npm run test", body: "npm run test", detail: "Test failed\nOutput:\nsecond line" },
      { kind: "verification", body: "npm run test", detail: "1 test passed" },
      { kind: "command", body: "npm run test -- --help", detail: undefined },
    ]);
  });

  it("reads actual VS Code wrapper shapes across a yielded cell and terminal poll", () => {
    const textBlock = (value: unknown) => ({ type: "input_text", text: JSON.stringify(value) });
    const text = [
      item("custom_tool_call", { name: "functions__exec", call_id: "wrapper", input: 'text(await tools.exec_command({ cmd: "npm.cmd run test:e2e", yield_time_ms: 1000 }));' }),
      item("custom_tool_call_output", { call_id: "wrapper", output: "Script running with cell ID g2:19\nOutput:" }),
      call("functions__wait", "cell", { cell_id: "g2:19" }),
      result("cell", [
        { type: "input_text", text: "Script completed\nOutput:" },
        textBlock({ status: "fulfilled", value: { session_id: 105, output: "Running tests" } }),
      ]),
      item("custom_tool_call", { name: "functions__exec", call_id: "poll", input: 'text(await tools.write_stdin({session_id:105,chars:""}));' }),
      item("custom_tool_call_output", { call_id: "poll", output: [
        { type: "text", text: "Script completed\nOutput:" },
        textBlock({ exit_code: 0, output: "2 passed" }),
      ] }),
    ].join("\n");

    expect(parseCodexSession(text).events).toMatchObject([
      { kind: "verification", body: "npm.cmd run test:e2e", detail: "2 passed", timestamp: time },
    ]);
  });

  it("records only successful patch evidence and never evaluates custom input", () => {
    const patch = "*** Begin Patch\n*** Update File: app.ts\n+export const example = 1;\n*** End Patch";
    const text = [
      item("custom_tool_call", { name: "apply_patch", call_id: "patch", input: patch }),
      item("custom_tool_call_output", { call_id: "patch", output: "Success. Updated the following files:\nM app.ts" }),
      item("custom_tool_call", { name: "functions__exec", call_id: "dynamic", input: 'await tools.exec_command({cmd:"npm run " + task});' }),
      item("custom_tool_call_output", { call_id: "dynamic", output: JSON.stringify({ exit_code: 0, output: "Ran a command" }) }),
      item("custom_tool_call", { name: "functions__exec", call_id: "formatted", input: 'const template = `tools.exec_command({cmd:"npm run build"})`;' }),
      item("custom_tool_call_output", { call_id: "formatted", output: JSON.stringify({ exit_code: 0 }) }),
      item("custom_tool_call", { name: "apply_patch", call_id: "missing", input: patch.replace("app.ts", "other.ts") }),
    ].join("\n");

    expect(parseCodexSession(text).events).toMatchObject([
      { kind: "change", title: "Changed app.ts", body: "app.ts", detail: patch },
    ]);
  });

  it("returns at most twelve bounded chronological events and keeps the first prompt and final completion", () => {
    const events = Array.from({ length: 24 }, (_, index) => prompt(`Prompt ${index} ${"a".repeat(4_200)}`));
    events.push(event("task_complete", { last_agent_message: "Finished the importer." }));
    const { events: normalized } = parseCodexSession(events.join("\n"));
    expect(normalized).toHaveLength(12);
    expect(normalized[0]?.body).toHaveLength(4000);
    expect(normalized[0]?.body).toMatch(/^Prompt 0 /);
    expect(normalized.at(-1)).toMatchObject({ kind: "completion", body: "Finished the importer." });
    expect(normalized.map((event) => Number(event.id.slice(6)))).toEqual(
      normalized.map((event) => Number(event.id.slice(6))).sort((a, b) => a - b),
    );
  });

  it("provides an empty result for empty files and inputs above the browser limit", () => {
    expect(parseCodexSession("\n  \r\n")).toEqual({ events: [], malformedLines: 0 });
    expect(parseCodexSession("x".repeat(MAX_SESSION_BYTES + 1))).toEqual({ events: [], malformedLines: 0 });
  });
});

const reviewOpening = "The following is the Codex agent history whose request action you are assessing";

it("rejects an approval sidecar and a fork with inherited interactive metadata", () => {
  for (const subagent of [{ other: "internal" }, { thread_spawn: {} }]) {
    const text = [
      record("session_meta", { source: { subagent } }),
      record("session_meta", { source: "vscode" }),
      prompt(reviewOpening + ". Internal fixture."),
      event("task_complete", { last_agent_message: "Approved." }),
    ].join("\n");
    expect(parseCodexSession(text)).toEqual({ events: [], malformedLines: 0, sessionKind: "internal" });
  }
});

it("filters approval text in both user channels and keeps the genuine interactive request", () => {
  const review = reviewOpening.replace("Codex agent", "CODEX\nagent");
  const raw = [
    record("session_meta", { source: "vscode" }),
    prompt(review),
    event("user_message", { message: review }),
    prompt("## Improve file import\n\nKeep the original file local."),
    event("user_message", { message: "## Improve file import\r\n\r\nKeep the original file local." }),
  ].join("\n");
  expect(parseCodexSession(raw).events).toMatchObject([{ kind: "prompt", title: "Improve file import" }]);
  expect(parseCodexSession(raw).events).toHaveLength(1);
  expect(parseCodexSession([prompt(review), event("task_complete", { last_agent_message: "Approved." })].join("\n")).events).toEqual([]);
});

it("coalesces mirrored patch results and excludes sensitive file metadata", () => {
  const patch = "*** Begin Patch\n*** Update File: src/import.ts\n+new code\n*** End Patch";
  const outcome = event("patch_apply_end", {
    call_id: "patch",
    success: true,
    changes: {
      "C:\\Users\\Example\\app\\src\\import.ts": { type: "update", unified_diff: "@@\n-old code\n+new code" },
      "C:\\Users\\Example\\app\\.env.local": { type: "add", content: "private fixture" },
      "C:\\Users\\Elsewhere\\other.ts": { type: "add", content: "outside fixture" },
    },
  });
  for (const results of [[result("patch", "Success. Updated the following files:"), outcome],
    [outcome, result("patch", "Success. Updated the following files:")]]) {
    const events = parseCodexSession([
      record("session_meta", { source: "vscode", cwd: "C:\\Users\\Example\\app" }),
      call("apply_patch", "patch", { patch }),
      ...results,
    ].join("\n")).events;
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({ title: "Changed import.ts", body: "src/import.ts", detail: "--- src/import.ts\n@@\n-old code\n+new code" });
  }
});

it("redacts recorded credentials before generating editable event titles", () => {
  const sample = "password=local-fixture-value";
  const { events } = parseCodexSession(prompt("Review " + sample));
  expect(events).toHaveLength(1);
  expect(events[0]).toMatchObject({
    title: "Review [credential redacted]",
    body: "Review [credential redacted]",
  });
  expect(JSON.stringify(events)).not.toContain(sample);
});
