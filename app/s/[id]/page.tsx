import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { OwnerDelete } from "../../../components/owner-delete";
import { ReplayPlayer } from "../../../components/replay/replay-player";
import { ShareStory } from "../../../components/share-story";
import { Wordmark } from "../../../components/wordmark";
import { REPLAY_SECONDS, STORY_ID, readStoryDraft } from "../../../lib/story";
import { storyDatabase } from "../../../lib/story-database";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Story · Buildstory", robots: { index: false, follow: false } };

export default async function PublicStory({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!STORY_ID.test(id)) notFound();
  const result = await storyDatabase()?.rpc("buildstory_get", { p_id: id });
  const story = readStoryDraft(result?.data);
  if (result && !result.error && !story) notFound();

  return (
    <div className="mx-auto max-w-[1200px] px-4 md:px-8">
      <header className="flex min-h-16 items-center justify-between gap-4 border-b border-border">
        <Wordmark />
        {story && <ShareStory path={`/s/${id}`} />}
      </header>
      <main className="py-6 md:py-8">
        {story ? (
          <>
            <h1 className="break-words text-2xl font-semibold tracking-tight md:text-3xl">{story.title}</h1>
            {story.description && <p className="mt-3 whitespace-pre-wrap break-words text-muted">{story.description}</p>}
            <div className="mt-6">
              <ReplayPlayer events={story.events} duration={REPLAY_SECONDS} />
            </div>
            <div className="mt-4"><OwnerDelete id={id} /></div>
          </>
        ) : (
          <>
            <h1 className="text-2xl font-semibold">Story unavailable</h1>
            <p className="mt-3 text-muted">Buildstory could not load this replay. Try again shortly.</p>
          </>
        )}
      </main>
    </div>
  );
}
