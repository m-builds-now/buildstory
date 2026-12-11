"use client";

import { Link2 } from "lucide-react";
import { useState } from "react";

export function ShareStory({ path }: { path: string }) {
  const [status, setStatus] = useState("");
  const [fallback, setFallback] = useState("");

  async function copy() {
    const url = new URL(path, window.location.origin).href;
    try {
      await navigator.clipboard.writeText(url);
      setStatus("Story link copied.");
      setFallback("");
    } catch {
      setFallback(url);
      setStatus("Select the story link to copy it.");
    }
  }

  return (
    <div className="relative">
      <button type="button" onClick={() => void copy()} className="inline-flex min-h-11 items-center gap-2 rounded-control border border-border px-3 text-sm hover:bg-surface">
        <Link2 aria-hidden="true" size={16} />
        {status === "Story link copied." ? "Copied" : "Copy link"}
      </button>
      <span className="sr-only" role="status">{status}</span>
      {fallback && (
        <input aria-label="Story link" readOnly value={fallback} onFocus={(event) => event.currentTarget.select()}
          className="absolute right-0 top-full z-10 mt-2 w-64 rounded-field border border-border bg-surface p-3 text-sm" />
      )}
    </div>
  );
}
