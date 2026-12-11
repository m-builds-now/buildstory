"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Link2, Pause, Play, RotateCcw, SkipBack, SkipForward } from "lucide-react";
import { EVENT_LABELS, REPLAY_SECONDS, type StoryEvent } from "../../lib/story";
import { ActivityMap } from "./activity-map";
import { ReplayStage } from "./replay-stage";
import styles from "./replay.module.css";

type ReplayPlayerProps = {
  events: StoryEvent[];
  duration?: number;
  shareUrl?: string;
};

const controlClassName =
  "inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-2 rounded-control text-ink transition-colors hover:bg-surface disabled:cursor-default disabled:text-muted/50 disabled:hover:bg-transparent";

function formatReplayTime(seconds: number) {
  const elapsed = Math.floor(seconds);
  return `${Math.floor(elapsed / 60)}:${String(elapsed % 60).padStart(2, "0")}`;
}

export function ReplayPlayer({ events, duration = REPLAY_SECONDS, shareUrl }: ReplayPlayerProps) {
  const timeline = useRef<HTMLElement>(null);
  const total = Number.isFinite(duration) && duration > 0 ? duration : REPLAY_SECONDS;
  const chapterDuration = total / Math.max(events.length, 1);
  const [elapsed, setElapsed] = useState(0);
  const [playRequested, setPlayRequested] = useState(false);
  const [copyState, setCopyState] = useState<"idle" | "copied" | "failed">("idle");
  const position = Math.min(elapsed, total);
  const chapter = Math.min(Math.floor(position / chapterDuration + 1e-9), events.length - 1);
  const activeEvent = events[chapter];
  const complete = position >= total;
  const playing = playRequested && !complete && Boolean(activeEvent);

  useEffect(() => {
    if (!playing) return;
    let lastTick = performance.now();
    const timer = window.setInterval(() => {
      const now = performance.now();
      const delta = (now - lastTick) / 1000;
      lastTick = now;
      setElapsed((current) => Math.min(current + delta, total));
    }, 50);
    return () => window.clearInterval(timer);
  }, [playing, total]);

  useEffect(() => {
    const list = timeline.current;
    const active = list?.querySelector<HTMLElement>('[aria-current="step"]');
    if (!list || !active) return;
    const listBounds = list.getBoundingClientRect();
    const activeBounds = active.getBoundingClientRect();
    if (activeBounds.left < listBounds.left) {
      list.scrollLeft += activeBounds.left - listBounds.left - 8;
    } else if (activeBounds.right > listBounds.right) {
      list.scrollLeft += activeBounds.right - listBounds.right + 8;
    }
  }, [chapter]);

  function seek(nextPosition: number) {
    if (complete) setPlayRequested(false);
    setElapsed(nextPosition);
  }

  const selectChapter = useCallback((index: number) => {
    setPlayRequested(false);
    setElapsed(index * chapterDuration);
  }, [chapterDuration]);

  function togglePlayback() {
    if (complete) setElapsed(0);
    setPlayRequested(!playing);
  }

  function restart() {
    setPlayRequested(false);
    setElapsed(0);
  }

  async function copyLink() {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(new URL(shareUrl, window.location.href).href);
      setCopyState("copied");
    } catch {
      setCopyState("failed");
    }
  }

  if (!activeEvent) {
    return (
      <section aria-label="Story replay" className="rounded-stage border border-border bg-surface p-6">
        <p className="text-muted">This story has no chapters.</p>
      </section>
    );
  }

  const positionLabel = formatReplayTime(position);
  const durationLabel = formatReplayTime(total);
  const playLabel = playing ? "Pause" : complete ? "Play again" : "Play";

  return (
    <section aria-label="Story replay" className="min-w-0 rounded-stage border border-border bg-canvas">
      <div className="grid min-w-0 divide-y divide-border overflow-hidden rounded-t-stage border-b border-border lg:grid-cols-[minmax(0,1.8fr)_minmax(0,1fr)] lg:divide-x lg:divide-y-0">
        <ActivityMap events={events} chapter={chapter} onSelect={selectChapter} />
        <ReplayStage event={activeEvent} />
      </div>
      <nav ref={timeline} aria-label="Event timeline" className="overflow-x-auto border-b border-border bg-surface/40 px-3 py-2 sm:px-5">
        <div className="grid w-max min-w-full items-stretch gap-1" style={{ gridTemplateColumns: `6rem repeat(${events.length}, minmax(5.25rem, 1fr))` }}>
          {["Prompts", "Files", "Commands", "Outcomes"].map((label, row) => (
            <span key={label} className="sticky left-0 z-10 flex items-center border-r border-border bg-canvas px-2 text-xs font-medium text-muted" style={{ gridColumn: 1, gridRow: row + 1 }}>{label}</span>
          ))}
          {events.map((event, index) => {
            const row = event.kind === "prompt" ? 1 : event.kind === "change" || event.kind === "code" ? 2 : event.kind === "command" || event.kind === "failure" ? 3 : 4;
            return (
              <button key={event.id} type="button" aria-label={`${index + 1}. ${event.title}`}
                aria-current={index === chapter ? "step" : undefined} onClick={() => selectChapter(index)}
                style={{ gridColumn: index + 2, gridRow: row }}
                className="min-h-11 rounded-control border border-border bg-canvas px-2.5 text-left text-xs text-ink transition-colors hover:bg-surface focus-visible:-outline-offset-2 aria-[current=step]:border-[#688b42] aria-[current=step]:bg-accent/40">
                <span className="block font-mono tabular-nums text-muted">{formatReplayTime(index * chapterDuration + 1e-9)}</span>
                <span className="whitespace-nowrap">{EVENT_LABELS[event.kind]}</span>
              </button>
            );
          })}
        </div>
      </nav>
      <div className="px-4 pb-3 sm:px-6 sm:pb-4">
        <div className="relative flex h-11 items-center">
          <div aria-hidden="true" className="pointer-events-none absolute inset-x-1 flex gap-1">
            {events.map((event, index) => {
              const progress = Math.min(1, Math.max(0, position / chapterDuration - index));
              return (
                <div
                  key={event.id}
                  className={`h-1.5 flex-1 overflow-hidden rounded-full ${chapter === index ? "bg-accent/40" : "bg-muted/60"}`}
                >
                  <div className="h-full bg-accent" style={{ width: `${progress * 100}%` }} />
                </div>
              );
            })}
          </div>
          <input
            aria-label="Seek replay"
            aria-valuetext={`${positionLabel} of ${durationLabel}, chapter ${chapter + 1} of ${events.length}`}
            type="range"
            min={0}
            max={total}
            step="any"
            value={position}
            onChange={(event) => seek(event.currentTarget.valueAsNumber)}
            className={`${styles.seek} relative h-full w-full cursor-pointer rounded-control`}
          />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
          <div className="flex items-center gap-1">
            <button
              type="button"
              aria-label={playLabel}
              title={playLabel}
              onClick={togglePlayback}
              className="grid size-11 shrink-0 place-items-center rounded-control bg-accent text-ink transition-colors hover:bg-accent/80"
            >
              {playing ? <Pause aria-hidden="true" size={18} /> : <Play aria-hidden="true" size={18} />}
            </button>
            <button
              type="button"
              aria-label="Previous chapter"
              title="Previous chapter"
              className={controlClassName}
              disabled={chapter === 0}
              onClick={() => seek((chapter - 1) * chapterDuration)}
            >
              <SkipBack aria-hidden="true" size={17} />
            </button>
            <button
              type="button"
              aria-label="Next chapter"
              title="Next chapter"
              className={controlClassName}
              disabled={chapter === events.length - 1}
              onClick={() => seek((chapter + 1) * chapterDuration)}
            >
              <SkipForward aria-hidden="true" size={17} />
            </button>
            <button
              type="button"
              aria-label="Restart"
              title="Restart"
              className={controlClassName}
              onClick={restart}
            >
              <RotateCcw aria-hidden="true" size={16} />
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-x-3">
            <span role="status" className="text-xs text-muted">
              {complete ? "Replay complete" : ""}
            </span>
            <span className="font-mono text-xs tabular-nums text-muted" aria-label="Replay time">
              <span className="text-ink">{positionLabel}</span> / {durationLabel}
            </span>
            {shareUrl && (
              <button
                type="button"
                aria-label="Copy link"
                onClick={copyLink}
                className={`${controlClassName} border border-border px-3 text-sm`}
              >
                <Link2 aria-hidden="true" size={16} />
                {copyState === "copied" ? "Copied" : "Copy link"}
              </button>
            )}
          </div>
        </div>
        <span role="status" className="sr-only">
          {copyState === "copied" && "Story link copied."}
          {copyState === "failed" && "Unable to copy automatically. A selectable link is available below."}
        </span>
        {shareUrl && copyState === "failed" && (
          <label className="mt-3 block text-sm text-muted">
            Copy this story link manually
            <input
              readOnly
              value={new URL(shareUrl, window.location.href).href}
              onFocus={(event) => event.currentTarget.select()}
              className="mt-1 min-h-11 w-full rounded-field border border-border bg-surface px-3 text-sm"
            />
          </label>
        )}
      </div>
    </section>
  );
}
