import { z } from "zod";
import { ApiError, ownChapter, route } from "@/lib/api";
import { updateChapter, usableText } from "@/lib/chapters";
import { MAX_CHAPTER_CHARS } from "@/lib/config";
import { db, rows } from "@/lib/db";
import { checkParse } from "@/lib/sarvam/documents";

type Context = { params: Promise<{ id: string }> };

/** The chapter, checking on Document AI first if it's still being read. */
export const GET = route(async (_request: Request, { params }: Context) => {
  let chapter = await ownChapter((await params).id);
  let progress: { done: number; total: number } | null = null;
  if (chapter.status === "parsing" && chapter.parse_job_id) {
    const job = await checkParse(chapter.parse_job_id);
    if (job.state === "running") progress = { done: job.done, total: job.total };
    else if (job.state === "failed") chapter = await updateChapter(chapter.id, { status: "failed", error: job.message });
    else if (!job.text)
      chapter = await updateChapter(chapter.id, { status: "failed", error: "No readable text was found. Try a sharper photo, or paste the text." });
    else chapter = await updateChapter(chapter.id, { status: "ready", text: job.text.slice(0, MAX_CHAPTER_CHARS) });
  }
  const { id, title, status, error, text } = chapter;
  return Response.json({ id, title, status, error, text, progress });
});

/** Saves edits made on the "check the text" step. */
export const PATCH = route(async (request: Request, { params }: Context) => {
  const chapter = await ownChapter((await params).id);
  if (chapter.status !== "ready") throw new ApiError(409, "This chapter is still being read.");
  const edit = z.object({ title: z.string().trim().min(1).max(200), text: z.string().max(500_000) }).parse(await request.json());
  await updateChapter(chapter.id, { title: edit.title, text: usableText(edit.text) });
  return Response.json({ id: chapter.id });
});

export const DELETE = route(async (_request: Request, { params }: Context) => {
  const chapter = await ownChapter((await params).id);
  const clips = await rows<{ audio_url: string | null }[]>(
    db().from("lines").select("audio_url, episodes!inner(chapter_id)").eq("episodes.chapter_id", chapter.id),
  );
  const quiz = await rows<{ audio_url: string | null; attempts: { id: string; answer_audio_url: string | null }[] }[]>(
    db().from("quiz_items").select("audio_url, attempts(id, answer_audio_url)").eq("chapter_id", chapter.id),
  );
  const doubts = await rows<{ answer_audio_url: string | null }[]>(
    db().from("doubts").select("answer_audio_url, episodes!inner(chapter_id)").eq("episodes.chapter_id", chapter.id),
  );
  const paths = [
    ...clips.map((c) => c.audio_url),
    ...quiz.flatMap((q) => [q.audio_url, ...q.attempts.flatMap((a) => [a.answer_audio_url, `${chapter.id}/feedback/${a.id}.mp3`])]),
    ...doubts.map((d) => d.answer_audio_url),
  ].filter((p): p is string => !!p);
  for (let i = 0; i < paths.length; i += 500) await db().storage.from("audio").remove(paths.slice(i, i + 500));
  if (chapter.source_paths.length) await db().storage.from("uploads").remove(chapter.source_paths);
  await rows(db().from("chapters").delete().eq("id", chapter.id));
  return new Response(null, { status: 204 });
});
