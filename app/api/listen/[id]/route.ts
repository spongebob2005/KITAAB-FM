import { ApiError, route } from "@/lib/api";
import { forGuests, SAMPLE_TAPE, sharedEpisode, viewOf } from "@/lib/episode-view";

/** A shared tape, for anyone with its link. */
export const GET = route(async (_request: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  if (id === SAMPLE_TAPE.id) return Response.json(SAMPLE_TAPE);
  const shared = await sharedEpisode(id);
  if (!shared) throw new ApiError(404, "This tape isn't shared any more, or the link is incomplete.");
  return Response.json(forGuests(await viewOf(shared.episode, shared.chapter), id));
});
