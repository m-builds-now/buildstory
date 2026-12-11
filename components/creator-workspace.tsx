"use client";

import { ArrowDown, FileUp, LockKeyhole } from "lucide-react";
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
      const { events, malformedLines } = parseCodexSession(await file.text());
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
    if (event.dataTransfer.files.length > 1) {
      setError("Choose one Codex session at a time.");
      return;
    }
    const file = event.dataTransfer.files[0];
    if (file) void importFile(file);
  }

  return (
    <div className="mx-auto max-w-[1200px] px-4 md:px-8">
      <header className="flex min-h-16 items-center justify-between gap-4 border-b border-border">
        <Wordmark />
        {!draft && (
          <a href="#example" className="inline-flex min-h-11 items-center gap-2 rounded-control text-sm text-muted transition-colors hover:text-ink">
            Watch example <ArrowDown aria-hidden="true" size={15} />
          </a>
        )}
      </header>
      {draft ? (
        <StoryEditor initialDraft={draft} skipped={skipped} onExit={() => setDraft(null)} />
      ) : (
        <main className="grid items-start gap-10 py-8 md:gap-12 md:py-16 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-12 lg:py-20">
          <section className="min-w-0">
            <h1 className="max-w-[12ch] text-balance text-[36px]/[1.1] font-semibold tracking-tight md:text-[56px]">
              GitHub shows what you built. This shows how.
            </h1>
            <p className="mt-4 max-w-[32ch] text-base leading-normal text-muted">
              Turn a Codex coding session into a short, shareable development story.
            </p>
            <div
              className={`mt-6 rounded-stage border border-dashed p-4 transition-colors md:mt-8 md:p-6 ${dragging ? "border-accent bg-accent/5" : "border-muted/45 bg-surface"}`}
              onDragEnter={(event) => {
                event.preventDefault();
                if (event.dataTransfer.types.includes("Files")) {
                  dragDepth.current += 1;
                  setDragging(true);
                }
              }}
              onDragOver={(event) => event.preventDefault()}
              onDragLeave={() => {
                dragDepth.current = Math.max(0, dragDepth.current - 1);
                if (dragDepth.current === 0) setDragging(false);
              }}
              onDrop={dropFile}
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
                className="mt-4 inline-flex min-h-11 items-center rounded-control bg-accent px-4 text-sm font-semibold text-canvas transition-colors hover:bg-accent/90 disabled:opacity-60"
                disabled={reading}
                onClick={() => picker.current?.click()}
              >
                {reading ? "Reading session…" : "Choose JSONL file"}
              </button>
            </div>
            {error && <p role="alert" className="mt-3 text-sm text-failure">{error}</p>}
            <p className="mt-4 flex items-start gap-2 text-sm text-muted">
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
          <section id="example" aria-labelledby="example-heading" className="min-w-0 scroll-mt-4">
            <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              <h2 id="example-heading" className="text-sm font-semibold">Illustrative replay</h2>
              <p className="font-mono text-xs text-muted">30 sec</p>
            </div>
            <ReplayPlayer events={exampleStory.events} />
          </section>
        </main>
      )}
    </div>
  );
}
