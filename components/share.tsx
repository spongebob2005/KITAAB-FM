"use client";
import Link from "next/link";
import { useState } from "react";
import { Avatar } from "@/components/avatar";
import { api, messageOf, useMe } from "@/lib/client";

/** Turns the listen-only link on and off. Nothing is shared until it's asked for. */
export function Share({ episodeId, title, initial }: { episodeId: string; title: string; initial: string | null }) {
  const [shareId, setShareId] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const me = useMe();
  const link = shareId && `${window.location.origin}/listen/${shareId}`;

  async function change(work: () => Promise<void>) {
    setBusy(true);
    setNote(null);
    setProblem(null);
    try {
      await work();
    } catch (e) {
      setProblem(messageOf(e));
    } finally {
      setBusy(false);
    }
  }
  const start = () =>
    change(async () => setShareId((await api<{ shareId: string }>(`/api/episodes/${episodeId}/share`, { method: "POST" })).shareId));
  const stop = () =>
    change(async () => {
      await api(`/api/episodes/${episodeId}/share`, { method: "DELETE" });
      setShareId(null);
      setNote("Sharing is off. The old link no longer works.");
    });
  const copy = () =>
    navigator.clipboard.writeText(link!).then(
      () => setNote("Link copied."),
      () => setNote("Select the link and copy it."),
    );

  return (
    <div className="mt-4 max-w-xl">
      {link ? (
        <>
          <label className="font-semibold" htmlFor="share-link">
            Anyone with this link can listen and read along
          </label>
          <div className="mt-1 flex flex-wrap gap-2">
            <input
              id="share-link"
              className="field w-auto min-w-0 flex-1 basis-52"
              readOnly
              autoFocus={!initial}
              value={link}
              onFocus={(e) => e.target.select()}
            />
            <button className="btn btn-main" onClick={() => void copy()}>
              Copy link
            </button>
            {"share" in navigator && (
              <button className="btn btn-plain" onClick={() => void navigator.share({ title, url: link }).catch(() => {})}>
                Send
              </button>
            )}
          </div>
          <p className="mt-2 text-soft">
            <span role="status" className="font-semibold text-ink">
              {note}
            </span>{" "}
            They can&apos;t see your chapter&apos;s text, your doubts or your quiz.
          </p>
          <p className="mt-2 flex items-center gap-2">
            <Avatar id={me?.avatar} className="size-8" />
            <span className="min-w-0 pt-1 wrap-anywhere">
              {me ? `They’ll see it’s from ${me.name}. ` : "They won’t know who it’s from. "}
              <Link className="link" href="/library">
                {me ? "Change your card" : "Add your name"}
              </Link>
            </span>
          </p>
          <button className="link min-h-11 text-soft" disabled={busy} onClick={() => void stop()}>
            {busy ? "Stopping…" : "Stop sharing"}
          </button>
        </>
      ) : (
        <button className="btn btn-plain" disabled={busy} onClick={() => void start()}>
          {busy ? "Making a link…" : "Share this tape"}
        </button>
      )}
      {!link && (
        <p role="status" className={note ? "mt-2 font-semibold" : "sr-only"}>
          {note}
        </p>
      )}
      {problem && (
        <p role="alert" className="mt-2 font-semibold text-rani">
          {problem}
        </p>
      )}
    </div>
  );
}
