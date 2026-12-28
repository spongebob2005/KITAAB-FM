"use client";
import Link from "next/link";
import { useState } from "react";
import { Avatar } from "@/components/avatar";
import { api, messageOf } from "@/lib/client";
import type { EpisodeView } from "@/lib/views";

/** Who a shared tape is from, and a place for it on the listener's own shelf. */
export function Gift({ tapeId, gift }: { tapeId: string; gift: NonNullable<EpisodeView["gift"]> }) {
  const [kept, setKept] = useState(gift.kept);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const name = gift.from?.name;

  async function change(next: boolean) {
    setBusy(true);
    setProblem(null);
    try {
      await api(`/api/listen/${tapeId}/keep`, { method: next ? "PUT" : "DELETE" });
      setKept(next);
    } catch (e) {
      setProblem(messageOf(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="mt-5 flex max-w-xl items-start gap-4">
      <Avatar id={gift.from?.avatar} className="size-16" />
      <div className="min-w-0">
        <p className="pt-1 font-semibold wrap-anywhere">{name ?? "A classmate"} shared this tape with you</p>
        <p className="text-soft wrap-anywhere">
          <span role="status">{kept ? "It’s on your shelf" : "Keep it on your shelf"}</span> for as long as {name ?? "they"} {name ? "shares" : "share"} it.
        </p>
        <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1">
          {kept && (
            <Link className="btn btn-plain" href="/library">
              Open your library
            </Link>
          )}
          {/* One button for both, so focus stays put after a press. */}
          <button className={kept ? "link min-h-11 text-soft" : "btn btn-main"} disabled={busy} onClick={() => void change(!kept)}>
            {kept ? "Take it off" : "Keep this tape"}
          </button>
        </div>
        {problem && (
          <p role="alert" className="mt-1 font-semibold text-rani">
            {problem}
          </p>
        )}
      </div>
    </div>
  );
}
