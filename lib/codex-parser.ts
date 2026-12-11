import { STORY_LIMITS, type StoryEvent } from "./story";
import { isApprovalReviewText } from "./internal-content";
import { redactImportedCredentials } from "./privacy";

export const MAX_SESSION_BYTES = 20 * 1024 * 1024;

type JsonObject = Record<string, unknown>;
type Operation =
  | { kind: "command" | "patch"; text: string; timestamp?: string }
  | { kind: "poll"; session: string };
type TerminalResult = { output: string; exit?: number; session?: string };

function object(value: unknown): JsonObject | undefined {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as JsonObject)
    : undefined;
}

function json(text: string): unknown {
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return undefined;
  }
}

function string(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function bounded(text: string, limit: number): string {
  const cleaned = redactImportedCredentials(
    text.replaceAll(/\u001b\[[0-?]*[ -/]*[@-~]/g, "")
      .replaceAll(/\u001b\][^\u0007\u001b]*(?:\u0007|\u001b\\)/g, "")
      .replaceAll("\0", ""),
  ).trim();
  return cleaned.length > limit ? `${cleaned.slice(0, limit - 1).trimEnd()}…` : cleaned;
}

function timestamp(value: unknown): string | undefined {
  const text = string(value);
  if (!/^\d{4}-\d\d-\d\dT/.test(text)) return undefined;
  const time = new Date(text);
  return Number.isFinite(time.getTime()) ? time.toISOString() : undefined;
}

function message(payload: JsonObject, contentType: string): string {
  if (!Array.isArray(payload.content)) return "";
  return payload.content
    .map(object)
    .filter((part) => part?.type === contentType)
    .map((part) => string(part?.text))
    .join("\n\n");
}

function userText(text: string): string {
  const cleaned = text.trim();
  if (/^(?:# AGENTS\.md instructions for|<(?:environment_context|permissions instructions|developer instructions|system instructions|agent\.ide_context)\b)/i.test(cleaned)) {
    return "";
  }
  if (!cleaned.startsWith("# Context from my IDE setup:")) return cleaned;
  const request = /^# Context from my IDE setup:[\s\S]*?^## My request:\s*([\s\S]*)/m.exec(cleaned);
  return request?.[1] ?? "";
}

function headline(text: string): string {
  const lines = text.split(/\r?\n/);
  const line = lines.map((part) => part.trim().replace(/^(?:#{1,6}|[-*>])\s+/, ""))
    .find((part) => /[\p{L}\p{N}]/u.test(part) && !part.startsWith("```")) ?? text;
  if (line.length <= 78) return line;
  const cut = line.lastIndexOf(" ", 77);
  return line.slice(0, cut > 38 ? cut : 77) + "…";
}

function localPath(value: string): string {
  return value.replace(/^\\\\\?\\/, "").replaceAll("\\", "/");
}

function fileReference(path: string, workspace: string): string {
  let file = localPath(path.trim());
  if (/^(?:[a-z]:|\/)/i.test(file)) {
    const prefix = workspace + "/";
    const inside = /^[a-z]:/i.test(workspace)
      ? file.toLowerCase().startsWith(prefix.toLowerCase())
      : file.startsWith(prefix);
    if (!workspace || !inside) return "";
    file = file.slice(prefix.length);
  }
  if (file.split("/").includes("..") || /(?:^|\/)(?:\.env(?:\.[^/]*)?|\.npmrc|\.netrc|\.git|\.codex|\.ssh|\.aws)(?:\/|$)/i.test(file)) return "";
  return file.replace(/^\.\//, "");
}

function fileTitle(files: string[]): string {
  const name = files[0].split("/").at(-1);
  return files.length === 1 ? `Changed ${name}` : `Changed ${name} and ${files.length - 1} more`;
}

function safeTerminalOutput(command: string, output: string): string {
  return /\b(?:printenv|env|export)\b|\.(?:env|npmrc|netrc|ssh|aws)\b|\b(?:password|api[_-]?key|secret|token)\b/i.test(command) ? "" : output;
}

function commandText(value: unknown): string {
  if (typeof value === "string") return value.trim();
  if (Array.isArray(value) && value.every((part) => typeof part === "string")) {
    return value.map((part: string) => (/\s/.test(part) ? JSON.stringify(part) : part)).join(" ");
  }
  return "";
}

// VS Code records custom functions.exec input as JavaScript. Extract literal tool arguments
// without evaluating the wrapper. Dynamic commands remain unsupported.
function wrappedOperations(source: string, time: string | undefined): Operation[] {
  const tokens = /\/\/[^\n]*|\/\*[\s\S]*?\*\/|\btools\.(?:(exec_command)\s*\(\s*\{\s*cmd\s*:\s*|(write_stdin)\s*\(\s*\{\s*session_id\s*:\s*|(apply_patch)\s*\(\s*)("(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*'|`(?:\\[\s\S]|[^`\\])*`|\d+)(?=\s*[},)])|\btools\.(exec_command|write_stdin|apply_patch)\s*\(|"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*'|`(?:\\[\s\S]|[^`\\])*`/g;
  const operations: Operation[] = [];
  for (const token of source.matchAll(tokens)) {
    const [, command, poll, patch, literal, unsupported] = token;
    if (unsupported) return [];
    if (poll && /^\d+$/.test(literal)) {
      operations.push({ kind: "poll", session: literal });
    }
    if (poll && !/^\d+$/.test(literal)) return [];
    if (!command && !patch) continue;
    if (!/^["'`]/.test(literal) || (literal.startsWith("`") && /(?<!\\)\$\{/.test(literal))) {
      return [];
    }
    const escapes: Record<string, string> = { n: "\n", r: "\r", t: "\t", b: "\b", f: "\f", v: "\v" };
    // Keep the decoded shell text verbatim. Skip escapes used to construct computed strings.
    const raw = literal.slice(1, -1);
    if (/(?:^|[^\\])(?:\\\\)*\\[0-9xu]/.test(raw)) return [];
    const text = raw.replace(/\\(\r\n|[\s\S])/g, (_, escape: string) =>
      escape === "\n" || escape === "\r\n" ? "" : (escapes[escape] ?? escape),
    );
    operations.push({ kind: command ? "command" : "patch", text, timestamp: time });
  }
  return operations;
}

function terminalResults(value: unknown, depth = 0): TerminalResult[] {
  if (depth > 5) return [];
  if (Array.isArray(value)) return value.flatMap((item) => terminalResults(item, depth + 1));
  const item = object(value);
  if (item) {
    if (item.type === "text" || item.type === "input_text") return terminalResults(item.text, depth + 1);
    if (item.status === "fulfilled") return terminalResults(item.value, depth + 1);
    const exit = typeof item.exit_code === "number" ? item.exit_code : undefined;
    const session = typeof item.session_id === "number" ? String(item.session_id) : undefined;
    return exit !== undefined || session ? [{ output: string(item.output), exit, session }] : [];
  }
  if (typeof value !== "string") return [];
  if (/^\s*[{[]/.test(value)) return terminalResults(json(value), depth + 1);

  // Legacy shell tools record the exit code and process session as labeled text.
  const marker = /^(?:Final output|Output):[ \t]*\r?\n/im.exec(value);
  const header = marker ? value.slice(0, marker.index) : value;
  const output = marker ? value.slice(marker.index + marker[0].length) : "";
  const exit = header.match(/^(?:Process exited with code |Exit code: )(-?\d+)\s*$/im);
  const session = header.match(/^Process running with session ID (\d+)\s*$/im);
  if (exit || session) return [{ output, exit: exit ? Number(exit[1]) : undefined, session: session?.[1] }];
  if (/^Success\. Updated the following files:/m.test(value)) return [{ output: value, exit: 0 }];
  return [];
}

function cellId(output: unknown): string | undefined {
  const header = typeof output === "string" ? output : Array.isArray(output) ? string(object(output[0])?.text) : "";
  return header.match(/^Script running with cell ID ([\w:-]+)\b/)?.[1];
}

function isVerification(command: string): boolean {
  const lines = command.trim().split(/\r?\n/);
  const onlyCommand = lines.at(-1) ?? "";
  if (lines.slice(0, -1).some((line) => line.trim() && !/^\s*(?:\$env:[\w]+\s*=|export\s+[\w]+=)/.test(line))) {
    return false;
  }
  if (/[;&|`$<>]/.test(onlyCommand) || /(?:^|\s)--(?:help|version|list)(?:\s|$)/.test(onlyCommand)) return false;
  return /^(?:npm(?:\.cmd)? (?:run )?(?:test(?::[\w-]+)?|lint|typecheck|build)|(?:npx )?(?:vitest|playwright|tsc|eslint)|git diff --check|(?:python -m )?pytest|cargo test|go test)(?:\s|$)/i.test(onlyCommand.trim());
}

const eventKinds: StoryEvent["kind"][] = [
  "prompt", "change", "verification", "failure", "completion", "code", "command",
];

function selectEvents(groups: Map<StoryEvent["kind"], StoryEvent[]>): StoryEvent[] {
  const everything = [...groups.values()].flat();
  const selected = new Set<StoryEvent>();
  if (everything.length <= STORY_LIMITS.events) {
    everything.forEach((event) => selected.add(event));
  } else {
    for (const kind of eventKinds) {
      const entries = groups.get(kind) ?? [];
      const event = ["prompt", "change"].includes(kind) ? entries[0] : entries.at(-1);
      if (event) selected.add(event);
    }
    for (let offset = 0; offset < STORY_LIMITS.events && selected.size < STORY_LIMITS.events; offset += 1) {
      for (const kind of eventKinds) {
        const event = groups.get(kind)?.at(-(offset + 1));
        if (event) selected.add(event);
        if (selected.size === STORY_LIMITS.events) break;
      }
    }
  }
  return [...selected].sort((a, b) => Number(a.id.slice(6)) - Number(b.id.slice(6)));
}

export function parseCodexSession(text: string): { events: StoryEvent[]; malformedLines: number; sessionKind?: "internal" } {
  const groups = new Map<StoryEvent["kind"], StoryEvent[]>();
  const calls = new Map<string, Operation[]>();
  const cells = new Map<string, Operation[]>();
  const sessions = new Map<string, Extract<Operation, { kind: "command" | "patch" }>>();
  const patchEvents = new Map<string, StoryEvent>();
  const seen = new Set<string>();
  let sourceSeen = false;
  let sawReviewMessage = false;
  let workspace = "";
  let malformedLines = 0;
  let eventNumber = 0;

  function add(kind: StoryEvent["kind"], title: string, content: string, time?: string, evidence = "") {
    if (isApprovalReviewText(content) || isApprovalReviewText(title)) return;
    const body = bounded(content, STORY_LIMITS.body);
    if (!body) return;
    const detail = isApprovalReviewText(evidence) ? "" : bounded(evidence, STORY_LIMITS.detail);
    const group = groups.get(kind) ?? [];
    const key = JSON.stringify([kind, body.replace(/\s+/g, " "), kind === "change" ? detail : ""]);
    if (seen.has(key)) return;
    seen.add(key);
    const event = {
      id: `event-${++eventNumber}`,
      kind,
      title: bounded(title, STORY_LIMITS.eventTitle),
      body,
      detail: detail || undefined,
      timestamp: time,
    };
    group.push(event);
    if (group.length > STORY_LIMITS.events) group.splice(1, 1);
    groups.set(kind, group);
    return event;
  }

  function addMessage(kind: "prompt" | "completion", raw: string, time?: string) {
    if (isApprovalReviewText(raw)) {
      if (kind === "prompt") sawReviewMessage = true;
      return;
    }
    const content = kind === "prompt" ? userText(raw) : raw;
    add(kind, headline(content), content, time);
  }

  function complete(operation: Operation, result: TerminalResult, time: string | undefined, callId: string) {
    let recorded: Exclude<Operation, { kind: "poll" }> | undefined;
    if (operation.kind === "poll") {
      recorded = sessions.get(operation.session);
      sessions.delete(operation.session);
    } else {
      recorded = operation;
    }
    if (!recorded) return;
    if (result.exit === undefined) {
      if (result.session) sessions.set(result.session, recorded);
      return;
    }
    if (recorded.kind === "patch") {
      if (result.exit !== 0) {
        const event = add("failure", `Patch failed · exit ${result.exit}`, "The recorded patch tool returned an error.", time);
        if (event) patchEvents.set(callId, event);
      } else if (/^\*\*\* Begin Patch/m.test(recorded.text)) {
        const headers = [...recorded.text.matchAll(/^\*\*\* (?:Update|Add|Delete) File: (.+)$/gm)];
        const files = headers.map((match) => fileReference(match[1], workspace)).filter(Boolean);
        if (!files.length) return;
        const safePatch = files.length === headers.length && headers.every((header, index) => header[1].trim() === files[index])
          ? recorded.text : "";
        const event = add("change", fileTitle(files), files.join("\n"), time, safePatch);
        if (event) patchEvents.set(callId, event);
      }
      return;
    }
    if (result.exit !== 0) {
      add("failure", `Exit ${result.exit} · ${headline(recorded.text)}`, recorded.text, time, safeTerminalOutput(recorded.text, result.output));
    } else if (isVerification(recorded.text)) {
      add("verification", `Passed · ${headline(recorded.text.trim().split(/\r?\n/).at(-1) ?? "")}`, recorded.text, time, safeTerminalOutput(recorded.text, result.output));
    } else {
      add("command", headline(recorded.text), recorded.text, recorded.timestamp ?? time);
    }
  }

  // The browser checks file bytes before reading it. The character guard also caps direct calls.
  if (text.length > MAX_SESSION_BYTES) return { events: [], malformedLines: 0 };

  for (const match of text.matchAll(/[^\n]+/g)) {
    const line = match[0].trim();
    if (!line) continue;
    const parsed = json(line);
    if (parsed === undefined) {
      malformedLines += 1;
      continue;
    }
    const record = object(parsed);
    const payload = object(record?.payload);
    if (!payload) continue;
    const time = timestamp(record?.timestamp);
    if (record?.type === "session_meta") {
      if (!sourceSeen && payload.source !== undefined) {
        sourceSeen = true;
        if (object(payload.source)?.subagent !== undefined || /^(?:subagent|review|approval_review)$/i.test(string(payload.source))) {
          return { events: [], malformedLines, sessionKind: "internal" };
        }
      }
      workspace = localPath(string(payload.cwd)).replace(/\/+$/, "") || workspace;
      continue;
    }

    if (record?.type === "event_msg") {
      if (payload.type === "patch_apply_end") {
        const callId = string(payload.call_id);
        const fallback = patchEvents.get(callId);
        if (callId) calls.delete(callId);
        if (payload.success === true) {
          const changes = Object.entries(object(payload.changes) ?? {}).flatMap(([path, value]) => {
            const change = object(value);
            const file = fileReference(path, workspace);
            if (!file || !["add", "update", "delete"].includes(string(change?.type))) return [];
            const diff = string(change?.unified_diff);
            return [{ file, diff }];
          });
          const files = changes.map(({ file }) => file);
          if (files.length) {
            const detail = changes.filter(({ diff }) => diff).map(({ file, diff }) => `--- ${file}\n${diff}`).join("\n\n");
            if (!fallback) {
              const event = add("change", fileTitle(files), files.join("\n"), time, detail);
              if (event && callId) patchEvents.set(callId, event);
            } else if (fallback.kind === "change" && detail && !isApprovalReviewText(detail)) {
              fallback.detail = bounded(detail, STORY_LIMITS.detail);
            }
          }
        } else if (payload.success === false && !fallback) {
          const event = add("failure", "Patch failed", "The recorded patch tool returned an error.", time);
          if (event && callId) patchEvents.set(callId, event);
        }
        continue;
      }
      if (payload.type === "user_message") addMessage("prompt", string(payload.message), time);
      if (payload.type === "task_complete" || payload.type === "turn_complete") {
        addMessage("completion", string(payload.last_agent_message), time);
      }
      if (payload.type === "agent_message" && payload.phase === "final_answer") {
        addMessage("completion", string(payload.message), time);
      }
      continue;
    }
    if (record?.type !== "response_item") continue;

    if (payload.type === "message") {
      if (payload.role === "user") addMessage("prompt", message(payload, "input_text"), time);
      if (payload.role === "assistant" && payload.phase === "final_answer") {
        addMessage("completion", message(payload, "output_text"), time);
      }
      continue;
    }

    const callId = string(payload.call_id);
    if (!callId || patchEvents.has(callId)) continue;
    if (payload.type === "function_call" || payload.type === "custom_tool_call") {
      const name = string(payload.name).split(/__|\./).at(-1);
      const args = object(json(string(payload.arguments))) ?? object(payload.arguments);
      if (name === "exec") {
        const operations = wrappedOperations(string(payload.input), time);
        if (operations.length) calls.set(callId, operations);
      } else if (name === "wait") {
        const cell = string(args?.cell_id);
        const operations = cells.get(cell);
        if (operations) calls.set(callId, operations);
        cells.delete(cell);
      } else if (name === "exec_command" || name === "shell_command" || name === "shell") {
        const command = commandText(args?.cmd ?? args?.command);
        if (command) calls.set(callId, [{ kind: "command", text: command, timestamp: time }]);
      } else if (name === "write_stdin" && typeof args?.session_id === "number") {
        calls.set(callId, [{ kind: "poll", session: String(args.session_id) }]);
      } else if (name === "apply_patch") {
        const patch = string(payload.input ?? args?.patch);
        if (patch) calls.set(callId, [{ kind: "patch", text: patch, timestamp: time }]);
      }
    }

    if (payload.type === "function_call_output" || payload.type === "custom_tool_call_output") {
      const operations = calls.get(callId);
      if (!operations) continue;
      calls.delete(callId);
      const cell = cellId(payload.output);
      if (cell) {
        cells.set(cell, operations);
        continue;
      }
      const results = terminalResults(payload.output);
      if (results.length !== operations.length) continue;
      operations.forEach((operation, index) => complete(operation, results[index], time, callId));
    }
  }

  if (sawReviewMessage && !groups.has("prompt")) return { events: [], malformedLines, sessionKind: "internal" };
  return { events: selectEvents(groups), malformedLines };
}
