import { z } from "zod";
import { ApiError, jsonFrom, ownChapter, route } from "@/lib/api";
import { db, rows, type Attempt, type QuizItem } from "@/lib/db";
import { UUID } from "@/lib/session";
import { schedule } from "@/lib/srs";

/** "I think I was right": trusts the listener and reschedules as a right answer. */
export const POST = route(async (request: Request) => {
  const { attemptId } = z.object({ attemptId: z.string().regex(UUID) }).parse(await jsonFrom(request));
  const attempt = await rows<(Attempt & { quiz_items: QuizItem }) | null>(
    db().from("attempts").select("*, quiz_items(*)").eq("id", attemptId).maybeSingle(),
  );
  if (!attempt) throw new ApiError(404, "This answer doesn't exist.");
  await ownChapter(attempt.quiz_items.chapter_id);
  const { box, nextDue } = schedule(attempt.box_before, 2, new Date(attempt.created_at));
  if (!attempt.overridden && attempt.score < 2) {
    const [latest] = await rows<{ id: string }[]>(
      db().from("attempts").select("id").eq("quiz_item_id", attempt.quiz_item_id).order("created_at", { ascending: false }).limit(1),
    );
    if (latest.id !== attempt.id) throw new ApiError(409, "You've answered this question again since.");
    await rows(db().from("attempts").update({ overridden: true }).eq("id", attempt.id));
    await rows(db().from("quiz_items").update({ box, next_due: nextDue.toISOString() }).eq("id", attempt.quiz_item_id));
  }
  return Response.json({ nextDue: nextDue.toISOString() });
});
