import { Aperture } from "lucide-react";
import Link from "next/link";

export function Wordmark({ onHome }: { onHome?: () => void } = {}) {
  return (
    <Link href="/" onClick={onHome ? (event) => { if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return; event.preventDefault(); onHome(); } : undefined} className="inline-flex min-h-11 items-center gap-2 rounded-control font-semibold tracking-tight">
      <Aperture aria-hidden="true" size={20} strokeWidth={1.8} />
      Buildstory
    </Link>
  );
}
