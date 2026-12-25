import { z } from "zod";
import { ApiError, explain, jsonFrom, ownChapter, route } from "@/lib/api";
import { parseChapter, updateChapter } from "@/lib/chapters";
import { db, rows, type Chapter } from "@/lib/db";

export const maxDuration = 120;

/** The browser finished uploading: hand the files to Document AI. */
export const POST = route(async (request: Request) => {
  const { id } = z.object({ id: z.string() }).parse(await jsonFrom(request));
  const chapter = await ownChapter(id);
  if (chapter.source_paths.length === 0) throw new ApiError(400, "This chapter has no files to read.");
  if (chapter.status === "failed") throw new ApiError(409, "This chapter couldn't be read. Add the file again.");
  // Reading costs credits, so only the first of several requests goes on.
  const claimed = await rows<unknown[]>(
    db().from("chapters").update({ status: "parsing" }).eq("id", id).eq("status", "uploading").select("id"),
  );
  if (claimed.length === 0) return Response.json({ id });
  try {
    await parseChapter(chapter, await uploadedFiles(chapter));
  } catch (error) {
    await updateChapter(id, { status: "failed", error: explain(error).message });
    throw error;
  }
  return Response.json({ id });
});

function uploadedFiles(chapter: Chapter) {
  return Promise.all(
    chapter.source_paths.map(async (path) => {
      const { data, error } = await db().storage.from("uploads").download(path);
      if (error) throw new ApiError(422, "The upload didn't finish. Add the file again.");
      return {
        data: new Uint8Array(await data.arrayBuffer()),
        filename: path.split("/").at(-1)!,
        contentType: path.endsWith(".pdf") ? "application/pdf" : path.endsWith(".png") ? "image/png" : "image/jpeg",
      };
    }),
  );
}
