import { hasPrivacyWarnings } from "../../../lib/privacy";
import { STORY_ID, STORY_LIMITS, readStoryDraft } from "../../../lib/story";
import { bearerToken, databaseFailure, storyDatabase } from "../../../lib/story-database";

async function readBoundedJson(request: Request): Promise<unknown> {
  const reader = request.body?.getReader();
  if (!reader) throw new SyntaxError();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  const chunks: string[] = [];
  let bytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > STORY_LIMITS.requestBytes) throw new RangeError();
      chunks.push(decoder.decode(value, { stream: true }));
    }
    chunks.push(decoder.decode());
  } catch (error) {
    await reader.cancel().catch(() => {});
    throw error;
  } finally {
    reader.releaseLock();
  }
  return JSON.parse(chunks.join(""));
}

export async function POST(request: Request) {
  const token = bearerToken(request);
  if (!token) return Response.json({ error: "A creator session is required." }, { status: 401 });

  let input: unknown;
  try {
    input = await readBoundedJson(request);
  } catch (error) {
    if (error instanceof RangeError) {
      return Response.json({ error: "This story is too large to publish." }, { status: 413 });
    }
    return Response.json({ error: "Invalid story data." }, { status: 400 });
  }
  if (!input || typeof input !== "object" || !("confirmed" in input) || input.confirmed !== true || !("story" in input)) {
    return Response.json({ error: "Confirm the privacy review before publishing." }, { status: 400 });
  }

  const story = readStoryDraft(input.story);
  if (!story || hasPrivacyWarnings(story)) {
    return Response.json({ error: "Review flagged text and check that every event has a title." }, { status: 400 });
  }

  const database = storyDatabase(token);
  if (!database) return Response.json({ error: "Publishing is not configured." }, { status: 503 });
  const { data, error, status } = await database.rpc("buildstory_publish", {
    p_title: story.title,
    p_description: story.description,
    p_events: story.events,
    p_confirmed: true,
  });
  if (error) return databaseFailure(error.code, status, "publish");
  if (typeof data !== "string" || !STORY_ID.test(data)) {
    return Response.json({ error: "Could not confirm publication." }, { status: 502 });
  }
  return Response.json({ id: data }, { status: 201 });
}
