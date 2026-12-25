import { ApiError, formFrom, currentTime, ownChapter, recordingFrom, route, spend, typedFrom } from "@/lib/api";
import { languageOf } from "@/lib/config";
import { db, rows, saveAudio, signAudio, type Attempt, type QuizItem } from "@/lib/db";
import { gradeAnswer, partsOf } from "@/lib/quiz";
import { keytermsFrom, transcribe } from "@/lib/sarvam/stt";
import { speak } from "@/lib/sarvam/tts";
import { UUID } from "@/lib/session";
import { schedule } from "@/lib/srs";
import type { AnswerView } from "@/lib/views";

export const maxDuration = 120;

/** Spoken or typed answer -> Saaras -> score (Prism, 105B) -> spoken feedback (Bulbul) -> next date. */
export const POST = route(async (request: Request) => {
  const form = await formFrom(request);
  const typed = typedFrom(form);
  const audio = typed === null ? recordingFrom(form) : null;
  const itemId = String(form.get("itemId"));
  if (!UUID.test(itemId)) throw new ApiError(404, "This question doesn't exist.");
  const item = await rows<QuizItem | null>(db().from("quiz_items").select().eq("id", itemId).maybeSingle());
  if (!item) throw new ApiError(404, "This question doesn't exist.");
  await ownChapter(item.chapter_id);
  const now = await currentTime();
  if (new Date(item.next_due) > now) throw new ApiError(409, "You've already answered this one. It will come back later.");

  await spend("answers");
  const transcript = typed ?? (await transcribe(audio!, keytermsFrom(item.question, ...item.key_points)));
  if (!transcript) throw new ApiError(422, "We couldn't hear any words. Hold the button and try again.");
  const { score, confidence, feedback } = await gradeAnswer(item, transcript, (await partsOf(item.chapter_id)).get(item.idea)?.source);

  const { box, nextDue } = schedule(item.box, score, now);
  // Matching on the old date means a double tap can't move the question twice.
  const moved = await rows<{ id: string }[]>(
    db().from("quiz_items").update({ box, next_due: nextDue.toISOString() }).eq("id", item.id).eq("next_due", item.next_due).select("id"),
  );
  if (moved.length === 0) throw new ApiError(409, "You've already answered this one. It will come back later.");
  const attempt = await rows<Attempt>(
    db()
      .from("attempts")
      .insert({ quiz_item_id: item.id, transcript, score, confidence, feedback, box_before: item.box, created_at: now.toISOString() })
      .select()
      .single(),
  );

  // The score is saved; losing a clip shouldn't lose the answer.
  const [spoken] = await Promise.all([
    speak(feedback, { speaker: item.speaker, language: languageOf(item.language).code })
      .then((clip) => saveAudio(`${item.chapter_id}/feedback/${attempt.id}.mp3`, clip.audio))
      .then(async (path) => (await signAudio([path])).get(path) ?? null)
      .catch((e) => (console.error(e), null)),
    audio &&
      saveAudio(`${item.chapter_id}/answers/${attempt.id}`, audio, audio.type.split(";")[0] || "audio/webm")
      .then((path) => rows(db().from("attempts").update({ answer_audio_url: path }).eq("id", attempt.id)))
      .catch(console.error),
  ]);
  const view: AnswerView = {
    attemptId: attempt.id,
    transcript,
    score,
    confidence,
    feedback,
    keyPoints: item.key_points,
    feedbackUrl: spoken,
    nextDue: nextDue.toISOString(),
  };
  return Response.json(view);
});
