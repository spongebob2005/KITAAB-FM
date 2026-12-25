import { z } from "zod";
import { fetchArticle } from "@/lib/article";
import { ApiError, currentUser, jsonFrom, route, spend } from "@/lib/api";
import { parseChapter, usableText } from "@/lib/chapters";
import { MAX_FILE_BYTES, MAX_PHOTOS, SOURCE_CODES } from "@/lib/config";
import { db, rows, type Chapter } from "@/lib/db";
import { SAMPLES } from "@/lib/samples";
import { titleFrom } from "@/lib/text";

export const maxDuration = 60;

const PDF = "application/pdf";
const Upload = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("files"),
    title: z.string().max(200),
    language: z.enum(SOURCE_CODES),
    files: z
      .array(z.object({ type: z.enum([PDF, "image/jpeg", "image/png"]), size: z.int().positive().max(MAX_FILE_BYTES) }))
      .min(1)
      .max(MAX_PHOTOS),
  }),
  z.object({ kind: z.literal("text"), title: z.string().max(200), text: z.string().max(500_000) }),
  z.object({ kind: z.literal("link"), url: z.string().max(2000), language: z.enum(SOURCE_CODES) }),
  z.object({ kind: z.literal("sample"), id: z.string() }),
]);

const EXTENSION = { [PDF]: "pdf", "image/jpeg": "jpg", "image/png": "png" };

/**
 * Starts a chapter from files, text, a link or a sample. Files go straight from the
 * browser to storage through the signed links returned here, then /api/upload/parse reads them.
 */
export const POST = route(async (request: Request) => {
  const user = await currentUser();
  const input = Upload.parse(await jsonFrom(request));
  const create = async (values: Partial<Chapter> & { title: string }) => {
    const title = titleFrom(values.title) || "Untitled chapter";
    return rows<Chapter>(db().from("chapters").insert({ user_id: user, ...values, title }).select().single());
  };
  const done = (chapter: Chapter) => Response.json({ id: chapter.id }, { status: 201 });

  if (input.kind === "sample") {
    const sample = SAMPLES.find((s) => s.id === input.id);
    if (!sample) throw new ApiError(404, "That sample doesn't exist.");
    await spend("chapters");
    return done(await create({ title: sample.title, text: usableText(sample.text), status: "ready" }));
  }
  if (input.kind === "text") {
    const text = usableText(input.text);
    await spend("chapters");
    return done(await create({ title: titleFrom(input.title) || firstWords(text), text, status: "ready" }));
  }
  if (input.kind === "link") {
    await spend("chapters");
    const article = await fetchArticle(input.url.trim());
    if (article.kind === "text") {
      return done(await create({ title: article.title, text: usableText(article.text), source_url: input.url, status: "ready" }));
    }
    const chapter = await create({ title: article.title, source_url: input.url, source_lang: input.language });
    return done(await parseChapter(chapter, [{ data: article.body, filename: "chapter.pdf", contentType: PDF }]));
  }

  if (input.files.some((f) => f.type === PDF) && input.files.length > 1)
    throw new ApiError(400, "Upload one PDF, or up to 10 photos.");
  await spend("chapters");
  const chapter = await create({ title: input.title, source_lang: input.language });
  const paths = input.files.map((f, i) => `${user}/${chapter.id}/${String(i).padStart(2, "0")}.${EXTENSION[f.type]}`);
  await rows(db().from("chapters").update({ source_paths: paths }).eq("id", chapter.id));
  const uploads = await Promise.all(
    paths.map(async (path) => {
      const { data, error } = await db().storage.from("uploads").createSignedUploadUrl(path);
      if (error) throw new Error(`Storage: ${error.message}`);
      return data.signedUrl;
    }),
  );
  return Response.json({ id: chapter.id, uploads }, { status: 201 });
});

const firstWords = (text: string) => text.replace(/^#+\s*/, "").split(/\s+/).slice(0, 7).join(" ").slice(0, 80);
