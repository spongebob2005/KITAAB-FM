import { currentTime, currentUser, route } from "@/lib/api";
import { db, rows, type Chapter, type Episode, type QuizItem } from "@/lib/db";
import { recallStatus } from "@/lib/srs";
import type { LibraryView } from "@/lib/views";

type Row = Pick<Chapter, "id" | "title" | "status" | "created_at"> & {
  episodes: Pick<Episode, "id" | "title" | "status" | "language" | "style" | "minutes" | "created_at">[];
  quiz_items: (Pick<QuizItem, "id" | "idx" | "idea" | "box" | "next_due"> & { attempts: { id: string }[] })[];
};

export const GET = route(async () => {
  const user = await currentUser();
  const now = await currentTime();
  const chapters = await rows<Row[]>(
    db()
      .from("chapters")
      .select(
        "id, title, status, created_at, episodes(id, title, status, language, style, minutes, created_at), quiz_items(id, idx, idea, box, next_due, attempts(id))",
      )
      .eq("user_id", user)
      .neq("status", "uploading")
      .order("created_at", { ascending: false })
      .limit(100),
  );
  const view: LibraryView = {
    now: now.toISOString(),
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
