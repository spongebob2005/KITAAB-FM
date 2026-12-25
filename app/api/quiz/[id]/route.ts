import { currentTime, ownChapter, route } from "@/lib/api";
import { QUIZ_SIZE, type LanguageId } from "@/lib/config";
import { db, rows, signAudio, type QuizItem } from "@/lib/db";
import { partsOf, questionAudio } from "@/lib/quiz";
import type { QuizView } from "@/lib/views";

export const maxDuration = 60;

/** Up to five questions that are due now, shakiest first. `id` is the chapter. */
export const GET = route(async (_request: Request, { params }: { params: Promise<{ id: string }> }) => {
  const chapter = await ownChapter((await params).id);
  const now = await currentTime();
  const items = await rows<QuizItem[]>(
    db().from("quiz_items").select().eq("chapter_id", chapter.id).order("box").order("next_due").order("idx"),
  );
  const due = items.filter((i) => new Date(i.next_due) <= now);
  const asking = due.slice(0, QUIZ_SIZE);
  const [paths, parts] = await Promise.all([Promise.all(asking.map(questionAudio)), partsOf(chapter.id)]);
  const urls = await signAudio(paths);
  const view: QuizView = {
    chapter: { id: chapter.id, title: chapter.title, language: chapter.language as LanguageId | null },
    total: items.length,
    dueCount: due.length,
    nextDue: items.map((i) => i.next_due).sort()[0] ?? null,
    questions: asking.map((q, i) => {
      const part = parts.get(q.idea);
      return {
        id: q.id,
        idea: q.idea,
        question: q.question,
        url: urls.get(paths[i] ?? "") ?? null,
        part: part ? { episodeId: part.episodeId, index: part.index } : null,
      };
    }),
  };
  return Response.json(view);
});
