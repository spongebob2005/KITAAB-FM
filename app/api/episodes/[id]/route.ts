import { after } from "next/server";
import { ownEpisode, route } from "@/lib/api";
import { db, rows, signAudio, type Line } from "@/lib/db";
import { runEpisode, segmentOf, sourcesFor } from "@/lib/pipeline";
import { toPassages } from "@/lib/text";
import type { EpisodeView } from "@/lib/views";

export const maxDuration = 300;

/** Everything the player needs. Also restarts a pipeline whose server went away. */
export const GET = route(async (_request: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { episode, chapter } = await ownEpisode((await params).id);
  const working = episode.status !== "ready" && episode.status !== "failed";
  if (working && (!episode.locked_until || new Date(episode.locked_until) < new Date())) after(() => runEpisode(episode.id));

  const lines = await rows<Line[]>(db().from("lines").select().eq("episode_id", episode.id).order("idx"));
  const urls = await signAudio(lines.map((l) => l.audio_url));
  const passages = toPassages(chapter.text);
  const outline = episode.outline_json;
  const view: EpisodeView = {
    id: episode.id,
    status: episode.status,
    error: episode.error,
    title: episode.title,
    language: episode.language,
    style: episode.style,
    minutes: episode.minutes,
    chapter: { id: chapter.id, title: chapter.title },
    ideas: (outline?.ideas ?? []).map((idea, i) => ({ title: idea.title, sources: outline?.sources?.[i] ?? sourcesFor(idea.passages, passages) })),
    recap: outline?.recap ?? [],
    lines: lines.map((l) => ({
      id: l.id,
      idea: segmentOf(l.idx),
      speaker: l.speaker,
      text: l.text,
      url: urls.get(l.audio_url ?? "") ?? null,
      durationMs: l.duration_ms,
    })),
  };
  return Response.json(view);
});
