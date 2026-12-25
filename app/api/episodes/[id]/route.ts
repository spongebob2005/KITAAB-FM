import { after } from "next/server";
import { ownEpisode, route } from "@/lib/api";
import { viewOf } from "@/lib/episode-view";
import { runEpisode } from "@/lib/pipeline";

export const maxDuration = 300;

/** Everything the player needs. Also restarts a pipeline whose server went away. */
export const GET = route(async (_request: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { episode, chapter } = await ownEpisode((await params).id);
  const working = episode.status !== "ready" && episode.status !== "failed";
  if (working && (!episode.locked_until || new Date(episode.locked_until) < new Date())) after(() => runEpisode(episode.id));
  return Response.json(await viewOf(episode, chapter));
});
