import { z } from "zod";
import { ApiError, currentUser, jsonFrom, route } from "@/lib/api";
import { db, rows } from "@/lib/db";
import { AVATARS, cleanName, isName, MAX_NAME } from "@/lib/listener";

const card = z.object({ name: z.string().max(200).transform(cleanName).refine(isName), avatar: z.enum(AVATARS) });

/** Saves the name and face on this listener's library card. */
export const PUT = route(async (request: Request) => {
  const user = await currentUser();
  const filled = card.safeParse(await jsonFrom(request));
  if (!filled.success) throw new ApiError(422, `Pick a face and write a name of up to ${MAX_NAME} letters.`);
  await rows(db().from("listeners").upsert({ user_id: user, ...filled.data }));
  return Response.json(filled.data);
});
