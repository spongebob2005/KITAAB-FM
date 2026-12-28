import "server-only";
import { db, rows, signAudio, type Chapter, type Episode, type Line } from "./db";
import { meFrom, type Me } from "./listener";
import { segmentOf, sourcesFor } from "./pipeline";
import { UUID } from "./session";
import sample from "./sample-tape.json";
import { toPassages } from "./text";
import type { EpisodeView } from "./views";

/** Everything the player needs. */
export async function viewOf(episode: Episode, chapter: Pick<Chapter, "id" | "title" | "text">): Promise<EpisodeView> {
  const lines = await rows<Line[]>(db().from("lines").select().eq("episode_id", episode.id).order("idx"));
  const urls = await signAudio(lines.map((l) => l.audio_url));
  const passages = toPassages(chapter.text);
  const outline = episode.outline_json;
  return {
    id: episode.id,
    status: episode.status,
    error: episode.error,
    title: episode.title,
    language: episode.language,
    style: episode.style,
    minutes: episode.minutes,
    shareId: episode.share_id ?? null,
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
}

/** A tape that comes with the app, so anyone can hear one without making it. */
export const SAMPLE_TAPE = sample as EpisodeView;

/** `owner` is the private id behind a library. It must never reach a browser. */
type Shared = { episode: Episode; chapter: Pick<Chapter, "id" | "title" | "text">; owner: string };
export async function sharedEpisode(shareId: string): Promise<Shared | null> {
  if (!UUID.test(shareId)) return null;
  const found = await rows<(Episode & { chapters: Shared["chapter"] & { user_id: string } }) | null>(
    db().from("episodes").select("*, chapters(id, title, text, user_id)").eq("share_id", shareId).eq("status", "ready").maybeSingle(),
  );
  if (!found) return null;
  const { chapters, ...episode } = found;
  const { user_id: owner, ...chapter } = chapters;
  return { episode, chapter, owner };
}

/** The card of whoever made a tape, or null if they never filled one in. */
export const listenerOf = async (user: string): Promise<Me | null> =>
  meFrom(await rows<{ name: string; avatar: string } | null>(db().from("listeners").select("name, avatar").eq("user_id", user).maybeSingle()));

/** What a guest gets: the tape itself, without the chapter behind it or the ids that lead to it. */
export const forGuests = (view: EpisodeView, shareId: string): EpisodeView => ({
  ...view,
  id: shareId,
  shareId: null,
  chapter: { id: "", title: view.chapter.title },
  ideas: view.ideas.map(({ title }) => ({ title, sources: [] })),
});
