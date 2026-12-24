import { after } from "next/server";
import { ownEpisode, route } from "@/lib/api";
import { db, rows } from "@/lib/db";
import { runEpisode } from "@/lib/pipeline";

export const maxDuration = 300;

/** Picks a failed episode up from the last step that worked. */
export const POST = route(async (_request: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { episode } = await ownEpisode((await params).id);
  const status = episode.outline_json ? "scripting" : "outlining";
  await rows(db().from("episodes").update({ status, error: null, locked_until: null }).eq("id", episode.id).eq("status", "failed"));
  after(() => runEpisode(episode.id));
  return Response.json({ id: episode.id });
});
