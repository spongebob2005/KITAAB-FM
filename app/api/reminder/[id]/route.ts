import { ownChapter, route } from "@/lib/api";
import { reminderTime, toGoogle, toIcs } from "@/lib/calendar";
import { db, rows } from "@/lib/db";

/** A calendar event for a chapter's next quiz: a file, or Google Calendar with `?to=google`. `id` is the chapter. */
export const GET = route(async (request: Request, { params }: { params: Promise<{ id: string }> }) => {
  const chapter = await ownChapter((await params).id);
  const [next] = await rows<{ next_due: string }[]>(
    db().from("quiz_items").select("next_due").eq("chapter_id", chapter.id).order("next_due").limit(1),
  );
  const url = new URL(request.url);
  const now = new Date(); // the real one: a calendar doesn't know about the demo clock
  const reminder = { id: chapter.id, title: chapter.title, at: reminderTime(next?.next_due, now), link: `${url.origin}/quiz/${chapter.id}` };
  if (url.searchParams.get("to") === "google") return Response.redirect(toGoogle(reminder), 302);
  return new Response(toIcs(reminder, now), {
    headers: { "content-type": "text/calendar; charset=utf-8", "content-disposition": 'attachment; filename="kitaab-fm-quiz.ics"', "cache-control": "no-store" },
  });
});
