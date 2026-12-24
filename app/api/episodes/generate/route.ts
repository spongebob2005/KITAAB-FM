import { after } from "next/server";
import { z } from "zod";
import { ApiError, checkDailyLimits, currentUser, ownChapter, route } from "@/lib/api";
import { LANGUAGE_IDS, STYLE_IDS } from "@/lib/config";
import { db, rows } from "@/lib/db";
import { runEpisode } from "@/lib/pipeline";

export const maxDuration = 300;

const Choices = z.object({
  chapterId: z.string(),
  language: z.enum(LANGUAGE_IDS),
  style: z.enum(STYLE_IDS),
  minutes: z.union([z.literal(5), z.literal(10), z.literal(15)]),
});

/** Answers at once with the new episode's id; the pipeline runs on after the response. */
export const POST = route(async (request: Request) => {
  const { chapterId, ...choices } = Choices.parse(await request.json());
  const chapter = await ownChapter(chapterId);
  if (chapter.status !== "ready") throw new ApiError(409, "This chapter is still being read.");
  await checkDailyLimits("episodes", await currentUser());
  const { id } = await rows<{ id: string }>(
    db().from("episodes").insert({ chapter_id: chapter.id, ...choices }).select("id").single(),
  );
  await rows(db().from("chapters").update({ language: choices.language }).eq("id", chapter.id));
  after(() => runEpisode(id));
  return Response.json({ id }, { status: 201 });
});
