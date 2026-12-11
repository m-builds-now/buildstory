import { createClient } from "@supabase/supabase-js";

export function storyDatabase(token?: string) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: {
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      fetch: (input, init) => fetch(input, { ...init, cache: "no-store" }),
    },
  });
}

export function bearerToken(request: Request) {
  return request.headers.get("authorization")?.match(/^Bearer ([\w.-]{1,8192})$/i)?.[1];
}

export function databaseFailure(code: string, status: number, operation: "publish" | "delete") {
  if (code === "PGRST202") {
    return Response.json({ error: "Publishing requires the Buildstory Supabase migration." }, { status: 503 });
  }
  if (status === 401 || status === 403 || code === "42501") {
    return Response.json({ error: "A valid creator session is required." }, { status: 401 });
  }
  return Response.json({ error: `Could not ${operation} the story. Try again.` }, { status: 502 });
}
