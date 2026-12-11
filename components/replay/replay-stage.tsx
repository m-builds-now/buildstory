import { memo, useLayoutEffect, useRef } from "react";
import {
  CheckCircle2,
  CircleAlert,
  Code2,
  Flag,
  GitPullRequest,
  MessageSquare,
  Terminal,
} from "lucide-react";
import type { StoryEvent } from "../../lib/story";
import styles from "./replay.module.css";

const stageStyles = {
  prompt: { label: "Prompt", icon: MessageSquare, color: "text-muted" },
  change: { label: "File change", icon: GitPullRequest, color: "text-muted" },
  code: { label: "Code excerpt", icon: Code2, color: "text-muted" },
  command: { label: "Command", icon: Terminal, color: "text-muted" },
  failure: { label: "Observed failure", icon: CircleAlert, color: "text-failure" },
  verification: { label: "Verification", icon: CheckCircle2, color: "text-success" },
  completion: { label: "Recorded completion", icon: Flag, color: "text-muted" },
} satisfies Record<StoryEvent["kind"], { label: string; icon: typeof Terminal; color: string }>;

function diffColor(line: string) {
  if (line.startsWith("+") && !line.startsWith("+++")) return "text-success";
  if (line.startsWith("-") && !line.startsWith("---")) return "text-failure";
  return "";
}

function RecordedText({ value, diff = false }: { value: string; diff?: boolean }) {
  return (
    <pre className="rounded-control border border-border bg-canvas px-4 py-3 font-mono text-sm leading-normal whitespace-pre-wrap text-ink [overflow-wrap:anywhere]">
      <code>
        {diff
          ? value.split("\n").map((line, index) => (
              <span key={index} className={diffColor(line)}>
                {index > 0 ? "\n" : ""}
                {line}
              </span>
            ))
          : value}
      </code>
    </pre>
  );
}

function formatSessionTime(timestamp?: string) {
  if (!timestamp) return undefined;
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return undefined;
  const [day, time] = date.toISOString().split("T");
  return `${day} ${time.slice(0, 8)} UTC`;
}

export const ReplayStage = memo(function ReplayStage({ event }: { event: StoryEvent }) {
  const viewport = useRef<HTMLDivElement>(null);
  const { label, icon: Icon, color } = stageStyles[event.kind];
  const sessionTime = formatSessionTime(event.timestamp);
  const isPrompt = event.kind === "prompt";
  const isCommand = event.kind === "command";
  const isChange = event.kind === "change";
  const isCode = event.kind === "code";

  useLayoutEffect(() => {
    viewport.current?.scrollTo(0, 0);
  }, [event.id]);

  return (
    <div className="flex h-[360px] flex-col rounded-t-stage border-b border-border bg-surface px-5 py-5 sm:px-6 sm:py-6">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs">
        <span className={`inline-flex items-center gap-2 text-sm font-medium ${color}`}>
          <Icon aria-hidden="true" size={16} />
          {label}
        </span>
        {sessionTime && (
          <span className="text-muted">
            Session time <time dateTime={event.timestamp} className="font-mono">{sessionTime}</time>
          </span>
        )}
      </div>
      <div className="flex min-h-0 min-w-0 flex-1 items-center pt-5">
        <div
          aria-label="Chapter content"
          className="max-h-full w-full min-w-0 overflow-y-auto rounded-control [overflow-wrap:anywhere]"
          ref={viewport}
          role="group"
          tabIndex={0}
        >
          <div key={event.id} className={styles.enter}>
            <h3 className={isPrompt ? "mb-3 text-sm font-medium text-muted" : "mb-3 text-2xl font-semibold tracking-tight text-ink"}>
              {event.title}
            </h3>
            {isPrompt ? (
              <blockquote className="max-w-3xl whitespace-pre-wrap text-2xl leading-tight font-medium tracking-tight text-ink sm:text-4xl">
                {event.body}
              </blockquote>
            ) : isCommand || (isCode && !event.detail) ? (
              <RecordedText value={event.body} />
            ) : (
              <p className="max-w-prose whitespace-pre-wrap text-sm leading-6 text-muted sm:text-base">{event.body}</p>
            )}
            {event.detail && (
              <div className="mt-3">
                <RecordedText value={event.detail} diff={isChange} />
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
});
