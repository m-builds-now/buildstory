"use client";

import { Trash2 } from "lucide-react";
import { useState, useSyncExternalStore } from "react";
import { deleteStory, ownerMarker } from "../lib/creator-client";

const noSubscription = () => () => {};
const serverSnapshot = () => false;
const buttonClass = "inline-flex min-h-11 items-center gap-2 rounded-control border border-border px-3 text-sm transition-colors hover:bg-surface disabled:opacity-50";

export function OwnerDelete({ id, showImmediately = false, onDeleted }: {
  id: string;
  showImmediately?: boolean;
  onDeleted?: () => void;
}) {
  const isOwner = useSyncExternalStore(noSubscription, () => {
    try {
      return localStorage.getItem(ownerMarker(id)) === "1";
    } catch {
      return false;
    }
  }, serverSnapshot);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (!showImmediately && !isOwner) return null;

  async function remove() {
    setBusy(true);
    setError("");
    try {
      await deleteStory(id);
      if (onDeleted) onDeleted();
      else window.location.reload();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Could not delete the story.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="text-sm">
      {confirm ? (
        <>
          <p className="mb-2 text-muted">Delete this story and disable its public link?</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={busy} className={`${buttonClass} text-failure`} onClick={() => void remove()}>
              {busy ? "Deleting…" : "Confirm deletion"}
            </button>
            <button type="button" disabled={busy} className={buttonClass} onClick={() => { setConfirm(false); setError(""); }}>Cancel</button>
          </div>
        </>
      ) : (
        <button type="button" className={`${buttonClass} text-muted`} onClick={() => setConfirm(true)}>
          <Trash2 aria-hidden="true" size={16} /> Delete story
        </button>
      )}
      {error && <p role="alert" className="mt-2 text-failure">{error}</p>}
    </div>
  );
}
