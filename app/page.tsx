export default function Home() {
  return (
    <div className="mx-auto max-w-[1200px] px-4 md:px-8">
      <header className="flex min-h-16 items-center border-b border-border">
        <span className="text-base font-semibold">Buildstory</span>
      </header>
      <main className="py-12 md:py-20">
        <h1 className="max-w-3xl text-balance text-[36px]/[1.1] font-semibold tracking-tight md:text-[56px]">
          GitHub shows what you built. This shows how.
        </h1>
        <p className="mt-4 max-w-md text-base leading-relaxed text-muted">
          Turn a Codex coding session into a short, shareable development story.
        </p>
      </main>
    </div>
  );
}
