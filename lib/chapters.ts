import "server-only";
import { ApiError } from "./api";
import { MAX_CHAPTER_CHARS, MAX_PAGES, MIN_CHAPTER_CHARS } from "./config";
import { db, rows, type Chapter } from "./db";
import { openPdf, slicePdf } from "./pdf";
import { startParse, type SourceFile } from "./sarvam/documents";
import { tidy } from "./text";

/** Checks chapter text is long enough to discuss and short enough to fit. */
export function usableText(raw: string): string {
  const text = tidy(raw);
  if (text.length < MIN_CHAPTER_CHARS) throw new ApiError(422, "There's too little text here for an episode. Add at least a few paragraphs.");
  if (text.length > MAX_CHAPTER_CHARS) throw new ApiError(422, "That's more than one chapter. Trim it to about 20 pages.");
  return text;
}

export const updateChapter = (id: string, values: Partial<Chapter>) =>
  rows<Chapter>(db().from("chapters").update(values).eq("id", id).select().single());

/** Hands files to Document AI. Reading continues there while the page polls. */
export async function parseChapter(chapter: Chapter, files: SourceFile[]): Promise<Chapter> {
  const ready = await Promise.all(files.map(limitPages));
  const job = await startParse(ready, chapter.source_lang);
  return updateChapter(chapter.id, { status: "parsing", parse_job_id: job, error: null });
}

async function limitPages(file: SourceFile): Promise<SourceFile> {
  if (file.contentType !== "application/pdf") return file;
  const pdf = await openPdf(file.data);
  if (!pdf || pdf.getPageCount() <= MAX_PAGES) return file;
  return { ...file, data: await slicePdf(pdf, 1, MAX_PAGES) };
}
