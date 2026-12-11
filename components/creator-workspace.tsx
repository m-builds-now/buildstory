"use client";

import { FileUp, LockKeyhole } from "lucide-react";
import { useRef, useState, type DragEvent } from "react";
import { exampleStory } from "../lib/example-story";
import { MAX_SESSION_BYTES, parseCodexSession } from "../lib/codex-parser";
import type { StoryDraft } from "../lib/story";
import { ReplayPlayer } from "./replay/replay-player";
import { StoryEditor } from "./story-editor";
import { Wordmark } from "./wordmark";

export function CreatorWorkspace() {
  const [draft, setDraft] = useState<StoryDraft | null>(null);
  const [skipped, setSkipped] = useState(0);
  const [reading, setReading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState("");
  const picker = useRef<HTMLInputElement>(null);
  const busy = useRef(false);
  const dragDepth = useRef(0);

  async function importFile(file: File) {
    if (busy.current) return;
    setError("");
    if (!file.name.toLowerCase().endsWith(".jsonl")) {
      setError("Choose a Codex session file ending in .jsonl.");
      return;
    }
    if (file.size > MAX_SESSION_BYTES) {
      setError(`Choose a session smaller than ${MAX_SESSION_BYTES / (1024 * 1024)} MB.`);
      return;
    }
    busy.current = true;
    setReading(true);
    try {
      const { events, malformedLines, sessionKind } = parseCodexSession(await file.text());
      if (sessionKind === "internal") {
        setError("This is an internal Codex log. Choose the primary development session.");
        return;
      }
      if (events.length === 0) {
        setError(malformedLines
          ? "This file contains invalid JSONL and no supported Codex events."
          : "No supported Codex events were found in this session.");
        return;
      }
      setSkipped(malformedLines);
      setDraft({ title: "", description: "", events });
    } catch {
      setError("Buildstory could not read this file. Choose it again to retry.");
    } finally {
      busy.current = false;
      setReading(false);
    }
  }

  function dropFile(event: DragEvent<HTMLElement>) {
    event.preventDefault();
    dragDepth.current = 0;
    setDragging(false);
    if (draft) return;
    if (event.dataTransfer.files.length > 1) {
      setError("Choose one Codex session at a time.");
      return;
    }
    const file = event.dataTransfer.files[0];
    if (file) void importFile(file);
  }

  return (
    <div className="mx-auto max-w-[1320px] px-4 md:px-8"
      onDragEnter={(event) => {
        if (!event.dataTransfer.types.includes("Files")) return;
        event.preventDefault();
        dragDepth.current += 1;
        if (!draft) setDragging(true);
      }}
      onDragOver={(event) => {
        if (!event.dataTransfer.types.includes("Files")) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = draft ? "none" : "copy";
      }}
      onDragLeave={(event) => {
        if (!event.dataTransfer.types.includes("Files")) return;
        dragDepth.current = Math.max(0, dragDepth.current - 1);
        if (!dragDepth.current) setDragging(false);
      }}
      onDrop={dropFile}
    >
      <header className="flex min-h-14 items-center justify-between gap-4 border-b border-border">
        <Wordmark onHome={draft ? () => { if (window.confirm("Return home and discard this local draft?")) setDraft(null); } : undefined} />
        {!draft && (
          <button type="button" disabled={reading} onClick={() => picker.current?.click()} className="inline-flex min-h-11 items-center gap-2 rounded-control text-sm font-medium text-ink hover:bg-surface">
            <FileUp aria-hidden="true" size={16} /> Import session
          </button>
        )}
      </header>
      {draft ? (
        <StoryEditor initialDraft={draft} skipped={skipped} onExit={() => setDraft(null)} />
      ) : (
        <main className="flex flex-col gap-4 py-5 md:gap-5 md:py-7">
          <section className="order-2 min-w-0" aria-label="Import a Codex session">
            <div
              className={`flex flex-wrap items-center justify-between gap-3 rounded-stage border border-dashed px-4 py-2 transition-colors ${dragging ? "border-accent bg-accent/5" : "border-muted/45 bg-surface"}`}
            >
              <div className="flex items-center gap-3">
                <FileUp aria-hidden="true" size={22} className="shrink-0 text-muted" />
                <p className="text-sm font-medium">Drop a Codex .jsonl file</p>
              </div>
              <input
                ref={picker}
                hidden
                type="file"
                accept=".jsonl"
                onChange={(event) => {
                  const file = event.currentTarget.files?.[0];
                  event.currentTarget.value = "";
                  if (file) void importFile(file);
                }}
              />
              <button
                type="button"
                className="inline-flex min-h-11 items-center rounded-control bg-accent px-4 text-sm font-semibold text-ink transition-colors hover:bg-accent/90 disabled:opacity-60"
                disabled={reading}
                onClick={() => picker.current?.click()}
              >
                {reading ? "Reading session…" : "Choose JSONL file"}
              </button>
            </div>
            {error && <p role="alert" className="mt-3 text-sm text-failure">{error}</p>}
            <p className="mt-3 flex items-start gap-2 text-sm text-muted">
              <LockKeyhole aria-hidden="true" size={16} className="mt-0.5 shrink-0" />
              Your original session stays in this browser.
            </p>
            <details className="mt-2 text-sm text-muted">
              <summary className="flex min-h-11 cursor-pointer items-center rounded-control underline decoration-border underline-offset-4 hover:text-ink">
                Where are my Codex sessions?
              </summary>
              <p className="max-w-[42ch] leading-normal">
                On Windows, open <code className="font-mono text-xs text-ink">%USERPROFILE%\.codex\sessions</code>.
                On macOS or Linux, open <code className="font-mono text-xs text-ink">~/.codex/sessions</code>.
                Look for a dated folder containing a <code className="font-mono text-xs text-ink">rollout-*.jsonl</code> file.
                If you set <code className="font-mono text-xs text-ink">CODEX_HOME</code>, check its sessions folder.
              </p>
            </details>
          </section>
          <section className="mx-auto max-w-3xl px-2 pb-2 text-center"><h1 className="font-serif text-[clamp(2rem,4vw,3rem)] leading-[1.05] tracking-tight">GitHub shows what you built.<br /> This shows how.</h1><p className="mt-3 text-sm text-muted sm:text-base">Replay your Codex session as an interactive story. Review it before you share.</p><button type="button" disabled={reading} onClick={() => picker.current?.click()} className="mt-4 min-h-11 rounded-control bg-accent px-5 text-sm font-semibold text-ink hover:bg-accent/80">Import a Codex session</button></section><section id="example" aria-labelledby="example-heading" className="min-w-0 scroll-mt-4">
            <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              <div>
                <h2 id="example-heading" className="text-xl font-semibold tracking-tight sm:text-2xl">Illustrative replay</h2>
                <p className="mt-1 text-sm text-muted">{exampleStory.title}</p>
              </div>
              <p className="font-mono text-xs text-muted">30 sec</p>
            </div>
            <ReplayPlayer events={exampleStory.events} />
          </section>
        </main>
      )}
    </div>
  );
}
