import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { STORY_ID, type StoryDraft } from "./story";

let client: SupabaseClient | undefined;

function creatorClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) throw new Error("Publishing is not configured.");
  return client ??= createClient(url, key);
}

async function creatorToken(createAccount: boolean) {
  const auth = creatorClient().auth;
  const { data: { session }, error } = await auth.getSession();
  if (session) return session.access_token;
  if (!createAccount) throw new Error("This browser does not have the creator session.");
  const expiredSession = error && ["refresh_token_not_found", "refresh_token_already_used", "session_not_found"].includes(error.code ?? "");
  if (error && !expiredSession) throw new Error("Could not check your creator session. Try publishing again.");
  const result = await auth.signInAnonymously();
  if (result.error || !result.data.session) {
    if (result.error?.code === "anonymous_provider_disabled") {
      throw new Error("Anonymous sign-ins must be enabled in Supabase to publish.");
    }
    throw new Error("Could not start a creator session. Try again.");
  }
  return result.data.session.access_token;
}

export function ownerMarker(id: string) {
  return `buildstory:owned:${id}`;
}

export async function publishStory(story: StoryDraft) {
  const token = await creatorToken(true);
  const response = await fetch("/api/stories", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ story, confirmed: true }),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok || typeof data?.id !== "string" || !STORY_ID.test(data.id)) {
    throw new Error(typeof data?.error === "string" ? data.error : "Could not publish the story. Try again.");
  }
  try {
    localStorage.setItem(ownerMarker(data.id), "1");
  } catch {
    // The current publication screen can still delete the story.
  }
  return data.id as string;
}

export async function deleteStory(id: string) {
  const token = await creatorToken(false);
  const response = await fetch(`/api/stories/${id}`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!response.ok) {
    const data = await response.json().catch(() => null);
    throw new Error(typeof data?.error === "string" ? data.error : "Could not delete the story. Try again.");
  }
  try {
    localStorage.removeItem(ownerMarker(id));
  } catch {
    // The database has already deleted the story.
  }
}
