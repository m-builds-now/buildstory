import { isApprovalReviewText } from "./internal-content";

export const EVENT_KINDS = [
  "prompt",
  "change",
  "code",
  "command",
  "failure",
  "verification",
  "completion",
] as const;

export type EventKind = (typeof EVENT_KINDS)[number];

export const EVENT_LABELS: Record<EventKind, string> = {
  prompt: "Prompt",
  change: "File change",
  code: "Code excerpt",
  command: "Command",
  failure: "Failure",
  verification: "Verification",
  completion: "Completion",
};

export type StoryEvent = {
  id: string;
  kind: EventKind;
  title: string;
  body: string;
  detail?: string;
  timestamp?: string;
};

export type StoryDraft = {
  title: string;
  description: string;
  events: StoryEvent[];
};

export const REPLAY_SECONDS = 30;
export const STORY_LIMITS = {
  title: 120,
  description: 500,
  events: 12,
  eventTitle: 120,
  body: 4000,
  detail: 8000,
  requestBytes: 192 * 1024,
};

export const STORY_ID = /^[a-f\d]{8}-[a-f\d]{4}-4[a-f\d]{3}-[89ab][a-f\d]{3}-[a-f\d]{12}$/i;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isText(value: unknown, limit: number): value is string {
  return typeof value === "string" && value.length <= limit && !value.includes("\0");
}

function readEvent(value: unknown): StoryEvent | null {
  if (!isRecord(value)) return null;
  const { id, kind, title, body, detail, timestamp } = value;
  if (
    typeof id !== "string" || !/^[a-zA-Z0-9_-]{1,64}$/.test(id) ||
    typeof kind !== "string" || !EVENT_KINDS.some((candidate) => candidate === kind) ||
    !isText(title, STORY_LIMITS.eventTitle) || !title.trim() ||
    !isText(body, STORY_LIMITS.body) || isApprovalReviewText(title) || isApprovalReviewText(body) ||
    (detail !== undefined && (!isText(detail, STORY_LIMITS.detail) || isApprovalReviewText(detail))) ||
    (timestamp !== undefined && (
      typeof timestamp !== "string" || timestamp.length > 40 ||
      !/^\d{4}-\d\d-\d\dT/.test(timestamp) || !Number.isFinite(Date.parse(timestamp))
    ))
  ) return null;

  return { id, kind: kind as EventKind, title: title.trim(), body, detail, timestamp };
}

export function readStoryDraft(value: unknown): StoryDraft | null {
  if (!isRecord(value)) return null;
  const { title, description, events } = value;
  if (
    !isText(title, STORY_LIMITS.title) || !title.trim() ||
    !isText(description, STORY_LIMITS.description) || isApprovalReviewText(title) || isApprovalReviewText(description) ||
    !Array.isArray(events) || events.length < 1 || events.length > STORY_LIMITS.events
  ) return null;

  const normalized: StoryEvent[] = [];
  const identifiers = new Set<string>();
  for (const event of events) {
    const parsed = readEvent(event);
    if (!parsed || identifiers.has(parsed.id)) return null;
    normalized.push(parsed);
    identifiers.add(parsed.id);
  }
  return { title: title.trim(), description: description.trim(), events: normalized };
}
