import { STORY_ID } from "../../../../lib/story";
import { bearerToken, databaseFailure, storyDatabase } from "../../../../lib/story-database";

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!STORY_ID.test(id)) return Response.json({ error: "Story not found." }, { status: 404 });
  const token = bearerToken(request);
  if (!token) return Response.json({ error: "A creator session is required." }, { status: 401 });

  const database = storyDatabase(token);
  if (!database) return Response.json({ error: "Publishing is not configured." }, { status: 503 });
  const { data, error, status } = await database.rpc("buildstory_delete", { p_id: id });
  if (error) return databaseFailure(error.code, status, "delete");
  if (data !== true) return Response.json({ error: "Story not found for this creator." }, { status: 404 });
  return new Response(null, { status: 204 });
}
