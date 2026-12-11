import Link from "next/link";
import { Wordmark } from "../../../components/wordmark";

export default function StoryNotFound() {
  return (
    <div className="mx-auto max-w-[1200px] px-4 md:px-8">
      <header className="flex min-h-16 items-center border-b border-border"><Wordmark /></header>
      <main className="py-12">
        <h1 className="text-2xl font-semibold">Story not found</h1>
        <p className="mt-3 text-muted">Check the address or ask the creator for an active story link.</p>
        <Link href="/" className="mt-4 inline-flex min-h-11 items-center rounded-control underline underline-offset-4">Go to Buildstory</Link>
      </main>
    </div>
  );
}
