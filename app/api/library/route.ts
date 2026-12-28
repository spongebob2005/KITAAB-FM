import { currentTime, currentUser, route } from "@/lib/api";
import { db, rows, type Chapter, type Episode, type QuizItem } from "@/lib/db";
import { listenerOf } from "@/lib/episode-view";
import { meFrom } from "@/lib/listener";
import { addDays, recallStatus } from "@/lib/srs";
import type { LibraryView } from "@/lib/views";

type Row = Pick<Chapter, "id" | "title" | "status" | "created_at"> & {
  episodes: Pick<Episode, "id" | "title" | "status" | "language" | "style" | "minutes" | "created_at">[];
  quiz_items: (Pick<QuizItem, "id" | "idx" | "idea" | "box" | "next_due"> & { attempts: { id: string }[] })[];
};

/** Tapes this listener kept from other people, newest first, without any that stopped being shared. */
async function keptBy(user: string): Promise<LibraryView["kept"]> {
  const links = await rows<{ share_id: string }[]>(
    db().from("kept").select("share_id").eq("user_id", user).order("created_at", { ascending: false }).limit(100),
  );
  if (links.length === 0) return [];
  const tapes = await rows<(Pick<Episode, "language" | "minutes"> & { share_id: string; chapters: { title: string; user_id: string } })[]>(
    db()
      .from("episodes")
      .select("share_id, language, minutes, chapters(title, user_id)")
      .in("share_id", links.map((l) => l.share_id))
      .eq("status", "ready"),
  );
  const makers = await rows<{ user_id: string; name: string; avatar: string }[]>(
    db().from("listeners").select("user_id, name, avatar").in("user_id", [...new Set(tapes.map((t) => t.chapters.user_id))]),
  );
  return links.flatMap(({ share_id }) => {
    const tape = tapes.find((t) => t.share_id === share_id);
    if (!tape) return [];
    const from = meFrom(makers.find((m) => m.user_id === tape.chapters.user_id));
    return [{ id: share_id, title: tape.chapters.title, language: tape.language, minutes: tape.minutes, from }];
  });
}

export const GET = route(async () => {
  const user = await currentUser();
  const now = await currentTime();
  const [chapters, me, studied, kept] = await Promise.all([
    rows<Row[]>(
      db()
        .from("chapters")
        .select(
          "id, title, status, created_at, episodes(id, title, status, language, style, minutes, created_at), quiz_items(id, idx, idea, box, next_due, attempts(id))",
        )
        .eq("user_id", user)
        .neq("status", "uploading")
        .order("created_at", { ascending: false })
        .limit(100),
    ),
    listenerOf(user),
    rows<{ created_at: string }[]>(
      db()
        .from("usage")
        .select("created_at")
        .eq("user_id", user)
        .gt("created_at", addDays(new Date(), -15).toISOString())
        .order("created_at", { ascending: false }),
    ),
    keptBy(user),
  ]);
  const view: LibraryView = {
    now: now.toISOString(),
    me,
    studied: studied.map((s) => s.created_at),
    kept,
    chapters: chapters.map((c) => {
      const items = [...c.quiz_items].sort((a, b) => a.idx - b.idx);
      return {
        id: c.id,
        title: c.title,
        status: c.status,
        recall: recallStatus(items, items.some((i) => i.attempts.length > 0), now),
        dueCount: items.filter((i) => new Date(i.next_due) <= now).length,
        nextDue: items.map((i) => i.next_due).sort()[0] ?? null,
        questions: items.map((i) => ({ idea: i.idea, box: i.box })),
        episodes: [...c.episodes].sort((a, b) => b.created_at.localeCompare(a.created_at)),
      };
    }),
  };
  return Response.json(view);
});
