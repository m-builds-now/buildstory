import { describe, expect, it } from "vitest";
import { POST } from "../app/api/stories/route";
import { DELETE } from "../app/api/stories/[id]/route";
import { hasPrivacyWarnings } from "../lib/privacy";
import { readStoryDraft, STORY_LIMITS, type StoryDraft } from "../lib/story";

const story: StoryDraft = {
  title: "Reading list",
  description: "",
  events: [{ id: "event-1", kind: "prompt", title: "Prompt", body: "Add a reading list" }],
};

function publishRequest(data: unknown, withAuthorization = true) {
  return new Request("http://localhost/api/stories", {
    method: "POST",
    headers: withAuthorization ? { Authorization: "Bearer placeholder" } : {},
    body: JSON.stringify(data),
  });
}

describe("publishing boundary", () => {
  it("returns only recognized fields and rejects invalid events", () => {
    const extra = { ...story, ignored: "private", events: [{ ...story.events[0], ignored: "private" }] };
    expect(readStoryDraft(extra)).toEqual(story);
    expect(readStoryDraft({ ...story, events: [...story.events, story.events[0]] })).toBeNull();
    expect(readStoryDraft({ ...story, events: [{ ...story.events[0], kind: "invented" }] })).toBeNull();
    expect(readStoryDraft({ ...story, events: [{ ...story.events[0], timestamp: "not a date" }] })).toBeNull();
  });

  it("requires authentication and explicit consent before using the database", async () => {
    expect((await POST(publishRequest({ confirmed: true, story }, false))).status).toBe(401);
    expect((await POST(publishRequest({ confirmed: false, story }))).status).toBe(400);
  });

  it("rejects over-size payloads and recognizable sensitive content", async () => {
    const oversized = await POST(publishRequest({ confirmed: true, story, padding: "x".repeat(STORY_LIMITS.requestBytes) }));
    expect(oversized.status).toBe(413);
    const flagged = { ...story, description: "password=made-up-value" };
    expect(hasPrivacyWarnings({ ...story, title: "C:/Users/Sample/session" })).toBe(true);
    expect(hasPrivacyWarnings(flagged)).toBe(true);
    expect(hasPrivacyWarnings(story)).toBe(false);
    expect((await POST(publishRequest({ confirmed: true, story: flagged }))).status).toBe(400);
  });

  it("rejects malformed delete IDs and unauthenticated deletion", async () => {
    const request = new Request("http://localhost/api/stories/invalid", { method: "DELETE" });
    expect((await DELETE(request, { params: Promise.resolve({ id: "invalid" }) })).status).toBe(404);
    expect((await DELETE(request, { params: Promise.resolve({ id: "00000000-0000-4000-8000-000000000000" }) })).status).toBe(401);
  });
});

it("rejects embedded approval-review content at the publish and retrieval boundary", async () => {
  const review = "The following is the Codex agent history whose request action you are assessing";
  for (const contaminated of [
    { ...story, title: review },
    { ...story, description: review },
    { ...story, events: [{ ...story.events[0], detail: review.replace("Codex agent", "CODEX\nagent") }] },
  ]) {
    expect(readStoryDraft(contaminated)).toBeNull();
    expect((await POST(publishRequest({ confirmed: true, story: contaminated }))).status).toBe(400);
  }
});
