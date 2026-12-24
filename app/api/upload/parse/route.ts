import { z } from "zod";
import { ApiError, ownChapter, route } from "@/lib/api";
import { parseChapter } from "@/lib/chapters";
import { db } from "@/lib/db";

export const maxDuration = 120;

/** The browser finished uploading: hand the files to Document AI. */
export const POST = route(async (request: Request) => {
  const { id } = z.object({ id: z.string() }).parse(await request.json());
  const chapter = await ownChapter(id);
  if (chapter.source_paths.length === 0) throw new ApiError(400, "This chapter has no files to read.");
  if (chapter.status === "parsing" || chapter.status === "ready") return Response.json({ id });
  const files = await Promise.all(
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
  await parseChapter(chapter, files);
  return Response.json({ id });
});
