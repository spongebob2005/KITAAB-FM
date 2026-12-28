import { ApiError, currentUser, route } from "@/lib/api";
import { db, rows } from "@/lib/db";
import { forGuests, listenerOf, SAMPLE_TAPE, sharedEpisode, viewOf } from "@/lib/episode-view";

/** A shared tape, for anyone with its link. */
export const GET = route(async (_request: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  if (id === SAMPLE_TAPE.id) return Response.json(SAMPLE_TAPE);
  const user = await currentUser();
  const shared = await sharedEpisode(id);
  if (!shared) throw new ApiError(404, "This tape isn't shared any more, or the link is incomplete.");
  const [view, from, kept] = await Promise.all([
    viewOf(shared.episode, shared.chapter),
    listenerOf(shared.owner),
    rows<unknown[]>(db().from("kept").select("share_id").eq("user_id", user).eq("share_id", id)),
  ]);
  return Response.json({ ...forGuests(view, id), gift: { from, mine: shared.owner === user, kept: kept.length > 0 } });
});
