import "server-only";
import { explain } from "./api";
import { PLAN, languageOf, styleOf } from "./config";
import { db, rows, saveAudio, type Chapter, type Episode, type Line } from "./db";
import { limiter } from "./pool";
import { Outline, Segment, checkOutline, outlinePrompt, segmentCheck, segmentPrompt, summaryPrompt } from "./prompts/podcast";
import { ensureQuiz } from "./quiz";
import { chatJson, chatText } from "./sarvam/llm";
import { speak } from "./sarvam/tts";
import { fixGender, mergeTurns, numbered, size, toPassages, toSections } from "./text";

const LEASE_SECONDS = 60;
export const SEGMENT_SIZE = 1000;
export const segmentOf = (idx: number) => Math.floor(idx / SEGMENT_SIZE);

/**
 * Makes an episode: outline, then dialogue one idea at a time, then a voice clip per line.
 *
 * Each step saves its result, so a run cut short by a crash or a time limit continues
 * where it stopped. A short lease, renewed while running, keeps two runs from overlapping.
 */
export async function runEpisode(id: string): Promise<void> {
  if (!(await rows<boolean>(db().rpc("claim_episode", { p_id: id, p_seconds: LEASE_SECONDS })))) return;
  const renew = setInterval(() => {
    const until = new Date(Date.now() + LEASE_SECONDS * 1000).toISOString();
    db().from("episodes").update({ locked_until: until }).eq("id", id).then(undefined, console.error);
  }, (LEASE_SECONDS * 1000) / 3);

  try {
    await makeEpisode(id);
    clearInterval(renew);
    await update(id, { status: "ready", error: null, locked_until: null });
  } catch (error) {
    clearInterval(renew);
    await update(id, { status: "failed", error: explain(error).message, locked_until: null });
  }
}

async function makeEpisode(id: string) {
  const episode = await rows<Episode>(db().from("episodes").select().eq("id", id).single());
  const chapter = await rows<Chapter>(db().from("chapters").select().eq("id", episode.chapter_id).single());
  const passages = toPassages(chapter.text);

  let outline = episode.outline_json;
  if (!outline) {
    outline = await makeOutline(chapter.title, passages, episode);
    outline.sources = outline.ideas.map((idea) => sourcesFor(idea.passages, passages));
    await update(id, { outline_json: outline, title: outline.title, status: "scripting" });
  }

  const sources = outline.sources ?? outline.ideas.map((idea) => sourcesFor(idea.passages, passages));
  const written = await rows<Line[]>(db().from("lines").select().eq("episode_id", id).order("idx"));

  // Quiz questions don't depend on the script, so write them alongside it.
  const quiz = ensureQuiz({ chapter, episode, outline, sources: sources.map((s) => s.join("\n\n")) });

  const run = { deleted: false };
  const slot = limiter(3);
  let toWrite = outline.ideas.length;
  const segments = outline.ideas.map((_, index) =>
    slot(async () => {
      const found = written.filter((l) => segmentOf(l.idx) === index);
      return found.length ? found : writeSegment(episode, outline, index, sources[index]);
    }).then(async (lines) => {
      if (--toWrite === 0) await update(id, { status: "voicing" });
      // Voice each segment as soon as it's written: listening can start before the rest is done.
      await settle(lines.filter((l) => !l.audio_url).map((line) => voiceLine(episode, line, run)));
    }),
  );
  await settle([...segments, quiz]);
}

/** Lets everything finish before reporting a failure, so clips already being made are kept for the retry. */
async function settle(tasks: Promise<unknown>[]) {
  const results = await Promise.allSettled(tasks);
  const failed = results.find((r) => r.status === "rejected");
  if (failed) throw failed.reason;
}

async function makeOutline(title: string, passages: string[], episode: Episode): Promise<Outline> {
  let material = numbered(passages);
  if (size(material) > 3000) {
    // Long chapter: summarise about 1,500 words at a time, keeping passage numbers.
    const slot = limiter(4);
    const summaries = await Promise.all(
      toSections(passages).map((which) => slot(() => chatText(summaryPrompt(passages, which), { temperature: 0.2 }))),
    );
    material = summaries.join("\n\n");
  }
  const outline = await chatJson(
    "outline",
    Outline,
    outlinePrompt({ title, material, language: episode.language, minutes: episode.minutes }),
    { temperature: 0.4, check: checkOutline(passages.length) },
  );
  return { ...outline, ideas: outline.ideas.slice(0, PLAN[episode.minutes].ideas) };
}

/** The source passages an idea cites, limited so a segment prompt stays focused. */
export function sourcesFor(cited: number[], passages: string[]): string[] {
  const valid = [...new Set(cited)].filter((p) => p >= 0 && p < passages.length).sort((a, b) => a - b);
  return valid.slice(0, 6).map((p) => passages[p]);
}

async function writeSegment(episode: Episode, outline: Outline, index: number, passages: string[]): Promise<Line[]> {
  const { language, style, minutes } = episode;
  const segment = await chatJson("segment", Segment, segmentPrompt({ outline, index, passages, language, style, minutes }), {
    temperature: 0.8,
    check: segmentCheck(language, passages.join("\n")),
  });
  const { hosts } = styleOf(style);
  const lines = mergeTurns(segment.lines).map(({ speaker, text }, i) => ({
    episode_id: episode.id,
    idx: index * SEGMENT_SIZE + i,
    speaker,
    text: fixGender(text, hosts[speaker].gender),
  }));
  return rows<Line[]>(db().from("lines").insert(lines).select().order("idx"));
}

async function voiceLine(episode: Episode, line: Line, run: { deleted: boolean }) {
  const host = styleOf(episode.style).hosts[line.speaker];
  const { audio, durationMs } = await speak(line.text, {
    speaker: host.voice,
    language: languageOf(episode.language).code,
    pace: host.pace,
    unless: () => run.deleted,
  });
  const path = await saveAudio(`${episode.chapter_id}/${episode.id}/${line.idx}.mp3`, audio);
  const kept = await rows<unknown[]>(
    db().from("lines").update({ audio_url: path, duration_ms: durationMs }).eq("id", line.id).select("id"),
  );
  if (kept.length > 0) return;
  // The chapter was deleted meanwhile: leave no clip behind, and stop paying for more.
  run.deleted = true;
  await db().storage.from("audio").remove([path]);
}

const update = (id: string, values: Partial<Episode>) => rows(db().from("episodes").update(values).eq("id", id));
