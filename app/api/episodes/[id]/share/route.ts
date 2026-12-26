import { ApiError, ownEpisode, route } from "@/lib/api";
import { db, rows } from "@/lib/db";

type Params = { params: Promise<{ id: string }> };

/** Makes a listen-only link. Asking again returns the same one. */
export const POST = route(async (_request: Request, { params }: Params) => {
  const { episode } = await ownEpisode((await params).id);
  if (episode.status !== "ready") throw new ApiError(409, "This tape is still being recorded. Share it once it's finished.");
  // Only fills an empty place, so two taps at once can't leave one of them with a dead link.
  await rows(db().from("episodes").update({ share_id: crypto.randomUUID() }).eq("id", episode.id).is("share_id", null));
  const now = await rows<{ share_id: string | null } | null>(db().from("episodes").select("share_id").eq("id", episode.id).maybeSingle());
  if (!now?.share_id) throw new ApiError(409, "Sharing was turned off at the same moment. Try again.");
  return Response.json({ shareId: now.share_id });
});

/** Stops sharing. The old link never works again; sharing later makes a new one. */
export const DELETE = route(async (_request: Request, { params }: Params) => {
  const { episode } = await ownEpisode((await params).id);
  await rows(db().from("episodes").update({ share_id: null }).eq("id", episode.id));
  return new Response(null, { status: 204 });
});
