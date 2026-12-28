import { ApiError, currentUser, route } from "@/lib/api";
import { db, rows } from "@/lib/db";
import { sharedEpisode } from "@/lib/episode-view";
import { UUID } from "@/lib/session";

type Params = { params: Promise<{ id: string }> };

/** Puts a classmate's tape on this listener's shelf. Keeping it twice changes nothing. */
export const PUT = route(async (_request: Request, { params }: Params) => {
  const user = await currentUser();
  const { id } = await params;
  const shared = await sharedEpisode(id);
  if (!shared) throw new ApiError(404, "This tape isn't shared any more, or the link is incomplete.");
  if (shared.owner === user) throw new ApiError(409, "This tape is yours. It's already in your library.");
  await rows(db().from("kept").upsert({ user_id: user, share_id: id }, { onConflict: "user_id,share_id", ignoreDuplicates: true }));
  return new Response(null, { status: 204 });
});

export const DELETE = route(async (_request: Request, { params }: Params) => {
  const user = await currentUser();
  const { id } = await params;
  if (UUID.test(id)) await rows(db().from("kept").delete().eq("user_id", user).eq("share_id", id));
  return new Response(null, { status: 204 });
});
