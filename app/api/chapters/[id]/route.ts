import { z } from "zod";
import { ApiError, jsonFrom, ownChapter, route } from "@/lib/api";
import { updateChapter, usableText } from "@/lib/chapters";
import { MAX_CHAPTER_CHARS } from "@/lib/config";
import { db, rows } from "@/lib/db";
import { checkParse } from "@/lib/sarvam/documents";
import { titleFrom } from "@/lib/text";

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
  // The server went away before Document AI took the files. Half an hour allows for a slow upload first.
  else if (chapter.status === "parsing" && Date.now() - new Date(chapter.created_at).getTime() > 30 * 60_000)
    chapter = await updateChapter(chapter.id, { status: "failed", error: "The upload didn't finish. Add the file again." });
  const { id, title, status, error, text } = chapter;
  return Response.json({ id, title, status, error, text, progress });
});

/** Saves edits made on the "check the text" step. */
export const PATCH = route(async (request: Request, { params }: Context) => {
  const chapter = await ownChapter((await params).id);
  if (chapter.status !== "ready") throw new ApiError(409, "This chapter is still being read.");
  const edit = z.object({ title: z.string().max(200).transform(titleFrom).pipe(z.string().min(1)), text: z.string().max(500_000) }).parse(await jsonFrom(request));
  await updateChapter(chapter.id, { title: edit.title, text: usableText(edit.text) });
  return Response.json({ id: chapter.id });
});

export const DELETE = route(async (_request: Request, { params }: Context) => {
  const chapter = await ownChapter((await params).id);
  const episodes = await rows<{ id: string }[]>(db().from("episodes").select("id").eq("chapter_id", chapter.id));
  await rows(db().from("chapters").delete().eq("id", chapter.id));
  const audio = db().storage.from("audio");
  await Promise.all([
    ...[...episodes.map((e) => e.id), "quiz", "doubts", "feedback", "answers"].map(async (folder) => {
      const { data, error } = await audio.list(`${chapter.id}/${folder}`, { limit: 1000 });
      if (error) throw new Error(`Storage: ${error.message}`);
      if (data.length) await audio.remove(data.map((file) => `${chapter.id}/${folder}/${file.name}`));
    }),
    chapter.source_paths.length > 0 && db().storage.from("uploads").remove(chapter.source_paths),
  ]).catch(console.error); // the chapter is already gone; only its private clips are left
  return new Response(null, { status: 204 });
});
