"use client";

import { ArrowLeft, ChevronRight, Eye, Trash2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { publishStory } from "../lib/creator-client";
import { hasPrivacyWarnings, privacyWarnings, redactFlaggedText } from "../lib/privacy";
import { EVENT_LABELS, readStoryDraft, STORY_LIMITS, type StoryDraft, type StoryEvent } from "../lib/story";
import { OwnerDelete } from "./owner-delete";
import { ShareStory } from "./share-story";
import { ReplayPlayer } from "./replay/replay-player";

const fieldClass = "w-full rounded-field border border-border bg-surface px-3 py-2 text-base text-ink";
const secondaryButton = "inline-flex min-h-11 items-center justify-center gap-2 rounded-control border border-border px-4 text-sm font-medium transition-colors hover:bg-surface";
const primaryButton = "inline-flex min-h-11 items-center justify-center gap-2 rounded-control bg-accent px-4 text-sm font-semibold text-ink transition-colors hover:bg-accent/90 disabled:cursor-not-allowed disabled:opacity-50";

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block min-w-0">
      <span className="mb-2 block text-sm font-medium">{label}</span>
      {children}
    </label>
  );
}

export function StoryEditor({ initialDraft, skipped, onExit }: {
  initialDraft: StoryDraft;
  skipped: number;
  onExit: () => void;
}) {
  const [draft, setDraft] = useState(initialDraft);
  const [selectedId, setSelectedId] = useState(initialDraft.events[0].id);
  const [preview, setPreview] = useState<StoryDraft | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [published, setPublished] = useState("");
  const [publishing, setPublishing] = useState(false);
  const [discard, setDiscard] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  const active = draft.events.find(({ id }) => id === selectedId);
  const shareUrl = published ? `/s/${published}` : undefined;

  useEffect(() => {
    heading.current?.focus();
  }, [preview, published]);

  function updateEvent(changes: Partial<StoryEvent>) {
    setDraft((previous) => ({
      ...previous,
      events: previous.events.map((event) => event.id === selectedId ? { ...event, ...changes } : event),
    }));
    setError("");
  }

  function removeEvent() {
    const index = draft.events.findIndex(({ id }) => id === selectedId);
    const events = draft.events.filter(({ id }) => id !== selectedId);
    setDraft({ ...draft, events });
    setSelectedId(events[Math.min(index, events.length - 1)]?.id ?? "");
  }

  function showPreview() {
    const reviewed = readStoryDraft(draft);
    if (!reviewed) {
      setError("Add a project title and at least one event. Each event needs a title.");
      return;
    }
    setError("");
    setConfirmed(false);
    setPreview(reviewed);
  }

  async function publish() {
    if (!preview || publishing || !confirmed || hasPrivacyWarnings(preview)) return;
    setPublishing(true);
    setStatus("");
    setError("");
    try {
      setPublished(await publishStory(preview));
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Could not publish the story. Try again.");
    } finally {
      setPublishing(false);
    }
  }

  const headingStyle = "w-fit rounded-control text-2xl font-semibold tracking-tight";

  if (preview) {
    const flaggedDetails = privacyWarnings(preview.title, preview.description);
    const flaggedEvents = preview.events.filter((event) => privacyWarnings(event.title, event.body, event.detail).length > 0);
    const flagged = flaggedDetails.length > 0 || flaggedEvents.length > 0;

    function reviewFlagged(eventId?: string) {
      if (eventId) setSelectedId(eventId);
      setConfirmed(false);
      setError("");
      setPreview(null);
    }

    function redactFlagged() {
      if (!preview) return;
      const redacted = {
        title: redactFlaggedText(preview.title),
        description: redactFlaggedText(preview.description),
        events: preview.events.map((event) => ({
          ...event,
          title: redactFlaggedText(event.title),
          body: redactFlaggedText(event.body),
          detail: event.detail === undefined ? undefined : redactFlaggedText(event.detail),
        })),
      };
      setDraft(redacted);
      setConfirmed(false);
      const reviewed = readStoryDraft(redacted);
      setPreview(reviewed);
      setError(reviewed ? "" : "Review the edited text before previewing again.");
      setStatus(reviewed ? "Flagged text was redacted. Review the updated preview before publishing." : "");
    }
    return (
      <main className="py-8 md:py-12">
        <h1 ref={heading} tabIndex={-1} className={headingStyle}>{published ? "Story published" : "Preview story"}</h1>
        <div className="mt-6 grid items-start gap-8 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <section className="min-w-0" aria-label="Story preview">
            <h2 className="mb-1 break-words text-2xl font-semibold">{preview.title}</h2>
            {preview.description && <p className="mb-4 break-words text-muted">{preview.description}</p>}
            <div className="mt-4">
              <ReplayPlayer events={preview.events} />
            </div>
          </section>
          <section aria-labelledby="publication-heading" className="order-first min-w-0 border-b border-border pb-6 lg:order-none lg:border-b-0 lg:border-l lg:pb-0 lg:pl-8">
            <h2 id="publication-heading" className="text-lg font-semibold">{published ? "Share your replay" : "Privacy review"}</h2>
            {published && shareUrl ? (
              <>
                <p className="mt-2 text-sm text-muted">Anyone with the link can watch this replay.</p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <Link href={shareUrl} target="_blank" rel="noopener noreferrer" className={primaryButton}>Open public story <ChevronRight aria-hidden="true" size={16} /></Link>
                  <ShareStory path={shareUrl} />
                  <OwnerDelete id={published} showImmediately onDeleted={() => {
                    setPublished("");
                    setConfirmed(false);
                    setStatus("The public link was removed.");
                  }} />
                </div>
                <a href={shareUrl} target="_blank" rel="noopener noreferrer" className="mt-3 block break-all font-mono text-xs underline">{new URL(shareUrl, window.location.origin).href}</a>
                <button type="button" className="mt-2 min-h-11 rounded-control text-sm text-muted underline underline-offset-4 hover:text-ink" onClick={onExit}>
                  Start another story
                </button>
              </>
            ) : (
              <>
                <p className="mt-2 text-sm leading-normal text-muted">
                  Check the title, description, and every event for private content. Automatic checks can miss sensitive information.
                </p>
                {flagged && (
                  <div className="mt-4 space-y-2">
                    <p className="text-sm text-failure" role="alert">Edit or remove the flagged text before publishing.</p>
                    <ul className="space-y-1 text-sm">
                      {flaggedDetails.length > 0 && <li><button type="button" className="min-h-11 underline" onClick={() => reviewFlagged()}>Review project title and description</button></li>}
                      {flaggedEvents.map((event) => (
                        <li key={event.id}>
                          <button type="button" className="min-h-11 text-left underline" onClick={() => reviewFlagged(event.id)}>
                            Review event {preview.events.indexOf(event) + 1} · {EVENT_LABELS[event.kind]}
                          </button>
                        </li>
                      ))}
                    </ul>
                    <button type="button" className={secondaryButton} onClick={redactFlagged}>Redact flagged text</button>
                  </div>
                )}
                <label className="mt-4 flex min-h-11 items-start gap-3 text-sm">
                  <input
                    type="checkbox"
                    className="mt-1 size-4 shrink-0 accent-accent"
                    checked={confirmed}
                    disabled={flagged || publishing}
                    onChange={(event) => setConfirmed(event.target.checked)}
                  />
                  <span>I reviewed this story and understand that anyone with the link can view it.</span>
                </label>
                <div className="mt-4 flex flex-wrap gap-2">
                  <button type="button" className={secondaryButton} disabled={publishing} onClick={() => {
                    setError("");
                    setStatus("");
                    setPreview(null);
                  }}>
                    <ArrowLeft aria-hidden="true" size={16} /> Back to editing
                  </button>
                  <button
                    type="button" className={primaryButton} disabled={!confirmed || flagged || publishing}
                    onClick={() => void publish()}
                  >
                    {publishing ? "Publishing…" : "Publish story"}
                  </button>
                </div>
              </>
            )}
            {status && <p role="status" className="mt-3 text-sm text-muted">{status}</p>}
            {error && <p role="alert" className="mt-3 text-sm text-failure">{error}</p>}
          </section>
        </div>
      </main>
    );
  }

  const storyWarnings = privacyWarnings(draft.title, draft.description);
  const activeWarnings = active ? privacyWarnings(active.title, active.body, active.detail) : [];

  return (
    <main className="py-8 md:py-12">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 ref={heading} tabIndex={-1} className={headingStyle}>Edit your story</h1>
        <button type="button" onClick={() => setDiscard(!discard)} className={secondaryButton}>
          <ArrowLeft aria-hidden="true" size={16} /> Import another session
        </button>
      </div>
      {discard && (
        <div className="mt-4 flex flex-wrap items-center gap-3 text-sm">
          <p>Discard this local draft?</p>
          <button type="button" className={secondaryButton} onClick={onExit}>Discard draft</button>
          <button type="button" className={secondaryButton} onClick={() => setDiscard(false)}>Keep editing</button>
        </div>
      )}
      {skipped > 0 && <p className="mt-3 text-sm text-muted">Skipped {skipped} malformed {skipped === 1 ? "line" : "lines"}.</p>}
      <div className="mt-6 grid gap-4 border-b border-border pb-6 md:grid-cols-2">
        <Field label="Project title">
          <input
            className={fieldClass} value={draft.title} placeholder="Name your project" maxLength={STORY_LIMITS.title}
            onChange={(event) => { setDraft({ ...draft, title: event.target.value }); setError(""); }}
          />
        </Field>
        <Field label="Description">
          <textarea
            className={fieldClass} value={draft.description} rows={1} maxLength={STORY_LIMITS.description}
            onChange={(event) => setDraft({ ...draft, description: event.target.value })}
          />
        </Field>
        {storyWarnings.length > 0 && <p className="text-sm text-failure">{storyWarnings.join(" · ")}</p>}
      </div>
      <div className="mt-6 grid gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] md:gap-8">
        <section aria-labelledby="events-heading" className="min-w-0">
          <h2 id="events-heading" className="mb-3 text-sm font-semibold">Events</h2>
          {draft.events.length === 0 ? (
            <p className="text-sm text-muted">No events remain. Import another session to start a story.</p>
          ) : (
            <ol className="max-h-56 divide-y divide-border overflow-y-auto rounded-field border border-border md:max-h-[28rem]">
              {draft.events.map((event) => {
                const flagged = privacyWarnings(event.title, event.body, event.detail).length > 0;
                return (
                  <li key={event.id}>
                    <button
                      type="button" aria-pressed={selectedId === event.id}
                      className="block min-h-11 w-full px-3 py-2 text-left text-sm transition-colors hover:bg-surface focus-visible:-outline-offset-2 aria-pressed:bg-surface aria-pressed:font-semibold aria-pressed:shadow-[inset_3px_0_0_#688b42]"
                      onClick={() => setSelectedId(event.id)}
                    >
                      <span className="block text-xs text-muted">{EVENT_LABELS[event.kind]}</span>
                      <span className="block break-words">{event.title || "Untitled event"}</span>
                      {flagged && <span className="text-xs text-failure">Review flagged text</span>}
                    </button>
                  </li>
                );
              })}
            </ol>
          )}
        </section>
        {active && (
          <section aria-labelledby="event-heading" className="min-w-0 space-y-4 rounded-field border border-border bg-canvas p-4 md:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 id="event-heading" className="text-sm font-semibold">{EVENT_LABELS[active.kind]}</h2>
              <button type="button" className={secondaryButton} onClick={removeEvent}>
                <Trash2 aria-hidden="true" size={16} /> Remove event
              </button>
            </div>
            {activeWarnings.length > 0 && <p role="status" className="text-sm text-failure">{activeWarnings.join(" · ")}. Edit or remove this text.</p>}
            <Field label="Event title">
              <input className={fieldClass} value={active.title} maxLength={STORY_LIMITS.eventTitle} onChange={(event) => updateEvent({ title: event.target.value })} />
            </Field>
            <Field label="Event text">
              <textarea className={fieldClass} value={active.body} rows={4} maxLength={STORY_LIMITS.body} onChange={(event) => updateEvent({ body: event.target.value })} />
            </Field>
            {(active.detail !== undefined || ["code", "change", "command", "failure", "verification"].includes(active.kind)) && (
              <Field label="Code or output">
                <textarea
                  className={`${fieldClass} font-mono text-sm`}
                  value={active.detail ?? ""} rows={4} maxLength={STORY_LIMITS.detail}
                  onChange={(event) => updateEvent({ detail: event.target.value })}
                />
              </Field>
            )}
            {active.timestamp && (
              <div className="flex flex-wrap items-center gap-x-3 text-sm text-muted">
                <span>Original timestamp <time dateTime={active.timestamp} className="font-mono text-xs">{active.timestamp}</time></span>
                <button type="button" className="min-h-11 rounded-control px-1 underline underline-offset-4 hover:text-ink" onClick={() => updateEvent({ timestamp: undefined })}>
                  Hide timestamp
                </button>
              </div>
            )}
          </section>
        )}
      </div>
      <section aria-label="Privacy and preview" className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-border pt-6">
        <div>
          <h2 className="text-sm font-semibold">Privacy review</h2>
          <p className="mt-1 max-w-[52ch] text-sm text-muted">
            Remove anything private before sharing. Only the reviewed story is sent when you publish.
          </p>
          {error && <p role="alert" className="mt-2 text-sm text-failure">{error}</p>}
        </div>
        <button type="button" className={primaryButton} onClick={showPreview} disabled={draft.events.length === 0}>
          <Eye aria-hidden="true" size={16} /> Preview story
        </button>
      </section>
    </main>
  );
}
