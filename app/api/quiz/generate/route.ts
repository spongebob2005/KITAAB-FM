import { z } from "zod";
import { ApiError, ownEpisode, route } from "@/lib/api";
import { sourcesFor } from "@/lib/pipeline";
import { ensureQuiz } from "@/lib/quiz";
import { toPassages } from "@/lib/text";

export const maxDuration = 120;

/** Writes a chapter's questions if it has none. Making an episode normally does this already. */
export const POST = route(async (request: Request) => {
  const { episodeId } = z.object({ episodeId: z.string() }).parse(await request.json());
  const { episode, chapter } = await ownEpisode(episodeId);
  const outline = episode.outline_json;
  if (!outline) throw new ApiError(409, "This episode isn't ready yet.");
  const passages = toPassages(chapter.text);
  await ensureQuiz({ chapter, episode, outline, sources: outline.ideas.map((i) => sourcesFor(i.passages, passages).join("\n\n")) });
  return Response.json({ id: chapter.id });
});
