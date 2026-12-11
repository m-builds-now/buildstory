import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { OwnerDelete } from "../../../components/owner-delete";
import { ReplayPlayer } from "../../../components/replay/replay-player";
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
      <header className="flex min-h-16 items-center border-b border-border"><Wordmark /></header>
      <main className="mx-auto max-w-4xl py-8 md:py-12">
        {story ? (
          <>
            <h1 className="break-words text-[36px]/[1.1] font-semibold tracking-tight md:text-[48px]">{story.title}</h1>
            {story.description && <p className="mt-3 whitespace-pre-wrap break-words text-muted">{story.description}</p>}
            <div className="mt-6">
              <ReplayPlayer events={story.events} duration={REPLAY_SECONDS} shareUrl={`/s/${id}`} />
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
