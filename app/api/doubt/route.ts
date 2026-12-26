import { ApiError, formFrom, ownEpisode, recordingFrom, route, spend, typedFrom } from "@/lib/api";
import { languageOf, styleOf } from "@/lib/config";
import { db, rows, saveAudio, signAudio, type Line } from "@/lib/db";
import { DoubtAnswer, doubtPrompt } from "@/lib/prompts/doubt";
import { chatJson } from "@/lib/sarvam/llm";
import { keytermsFrom, transcribe } from "@/lib/sarvam/stt";
import { speak } from "@/lib/sarvam/tts";
import { UUID } from "@/lib/session";
import type { DoubtView } from "@/lib/views";

export const maxDuration = 120;

/** Spoken or typed doubt -> Saaras -> 105B, answering only from the chapter -> the host's voice. */
export const POST = route(async (request: Request) => {
  const form = await formFrom(request);
  const typed = typedFrom(form);
  const audio = typed === null ? recordingFrom(form) : null;
  const { episode, chapter } = await ownEpisode(String(form.get("episodeId")));
  const lineId = String(form.get("lineId") ?? "");
  const line = UUID.test(lineId)
    ? await rows<Line | null>(db().from("lines").select().eq("id", lineId).eq("episode_id", episode.id).maybeSingle())
    : null;

  await spend("doubts");
  const question =
    typed ?? (await transcribe(audio!, keytermsFrom(line?.text ?? "", ...(episode.outline_json?.ideas ?? []).map((i) => i.title))));
  if (!question) throw new ApiError(422, "We couldn't hear any words. Hold the button and try again.");
  const { answer, in_chapter } = await chatJson(
    "doubt",
    DoubtAnswer,
    doubtPrompt({
      title: chapter.title,
      chapter: chapter.text,
      question,
      nowPlaying: line?.text,
      style: episode.style,
      language: episode.language,
    }),
    { temperature: 0.3 },
  );

  const id = crypto.randomUUID();
  const host = styleOf(episode.style).hosts.A;
  const path = await speak(answer, { speaker: host.voice, language: languageOf(episode.language).code, pace: host.pace })
    .then((clip) => saveAudio(`${chapter.id}/doubts/${id}.mp3`, clip.audio))
    .catch((e) => (console.error(e), null));
  try {
    await rows(
      db().from("doubts").insert({ id, episode_id: episode.id, question_text: question, answer_text: answer, answer_audio_url: path }),
    );
  } catch (error) {
    // Nothing points to the clip now. If the chapter was deleted meanwhile, say that instead.
    if (path) await db().storage.from("audio").remove([path]);
    await ownEpisode(episode.id);
    throw error;
  }
  const view: DoubtView = { id, question, answer, inChapter: in_chapter, url: path ? ((await signAudio([path])).get(path) ?? null) : null };
  return Response.json(view);
});
