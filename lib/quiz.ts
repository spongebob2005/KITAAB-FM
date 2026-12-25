import "server-only";
import { PLAN, languageOf, styleOf } from "./config";
import { db, rows, saveAudio, type Chapter, type Episode, type QuizItem } from "./db";
import { once } from "./pool";
import type { Outline } from "./prompts/podcast";
import { Grade, Questions, checkGrade, checkQuestions, gradePrompt, quizPrompt } from "./prompts/quiz";
import { chatJson } from "./sarvam/llm";
import { judge } from "./sarvam/prism";
import { speak } from "./sarvam/tts";
import { addDays, type Score } from "./srs";

/** Writes a chapter's questions once. Later episodes of the same chapter share them. */
type QuizInput = { chapter: Chapter; episode: Episode; outline: Outline; sources: string[] };
export const ensureQuiz = (input: QuizInput) => once(`quiz ${input.chapter.id}`, () => writeQuiz(input));

async function writeQuiz(input: QuizInput): Promise<void> {
  const { chapter, episode, outline, sources } = input;
  const existing = await rows<{ id: string }[]>(db().from("quiz_items").select("id").eq("chapter_id", chapter.id).limit(1));
  if (existing.length > 0) return;

  const count = PLAN[episode.minutes].questions;
  const { questions } = await chatJson(
    "quiz",
    Questions,
    quizPrompt({ outline, sources, language: episode.language, count }),
    { temperature: 0.5, check: checkQuestions },
  );
  const items = questions.slice(0, 10).map((q, idx) => ({
    chapter_id: chapter.id,
    idx,
    idea: outline.ideas[q.idea]?.title ?? outline.ideas[0].title,
    kind: q.kind,
    question: q.question,
    key_points: q.key_points,
    language: episode.language,
    speaker: styleOf(episode.style).hosts.A.voice,
    next_due: addDays(new Date(), 1).toISOString(),
  }));
  // Two runs could race here; the unique (chapter_id, idx) keeps the first set.
  await rows(db().from("quiz_items").upsert(items, { onConflict: "chapter_id,idx", ignoreDuplicates: true }));
}

type Part = { episodeId: string; index: number; source: string };
/** Where each idea of a chapter is explained: the tape, the part of it, and the passages it came from. */
export async function partsOf(chapterId: string): Promise<Map<string, Part>> {
  const episodes = await rows<Pick<Episode, "id" | "outline_json">[]>(
    db().from("episodes").select("id, outline_json").eq("chapter_id", chapterId).eq("status", "ready").order("created_at"),
  );
  const parts = new Map<string, Part>();
  // Questions name an idea by its title. The oldest tape comes first, because the questions were written from it.
  for (const { id, outline_json: outline } of episodes)
    outline?.ideas.forEach((idea, index) => {
      if (!parts.has(idea.title)) parts.set(idea.title, { episodeId: id, index, source: outline.sources?.[index]?.join("\n\n") ?? "" });
    });
  return parts;
}

/** Path of the clip in which the host asks this question, made the first time it's needed. */
export async function questionAudio(item: QuizItem): Promise<string | null> {
  if (item.audio_url) return item.audio_url;
  try {
    return await once(`question ${item.id}`, async () => {
      const { audio } = await speak(item.question, { speaker: item.speaker, language: languageOf(item.language).code });
      const path = await saveAudio(`${item.chapter_id}/quiz/${item.id}.mp3`, audio);
      await rows(db().from("quiz_items").update({ audio_url: path }).eq("id", item.id));
      return path;
    });
  } catch (error) {
    console.error(error); // the question is on screen too, so the quiz can go on without sound
    return null;
  }
}

/** Prism decides the score; 105B explains it. If Prism is unavailable, 105B does both. */
export async function gradeAnswer(item: QuizItem, answer: string, source?: string) {
  const verdict = await judge({ question: item.question, keyPoints: item.key_points, answer }).catch((error) => {
    console.error("Prism unavailable, grading with 105B only:", error);
    return null;
  });
  const grade = await chatJson(
    "grade",
    Grade,
    gradePrompt({ question: item.question, keyPoints: item.key_points, answer, language: item.language, score: verdict?.score, source }),
    { temperature: 0.3, check: checkGrade },
  );
  return {
    score: (verdict?.score ?? grade.score) as Score,
    confidence: verdict?.confidence ?? null,
    feedback: grade.feedback,
  };
}
