import "server-only";
import type { Score } from "../srs";
import { sarvam } from "./client";

const SCORES: Record<string, Score> = { correct: 2, partly: 1, wrong: 0 };

/** Sarvam Prism: decides correct / partly / wrong, with how likely that verdict is. */
export async function judge(input: { question: string; keyPoints: string[]; answer: string }) {
  const { answers } = await sarvam().decisions.create({
    model: "sarvam-prism",
    state: { question: input.question, expected_key_points: input.keyPoints, spoken_answer: input.answer },
    questions: {
      verdict: {
        type: "choice",
        instructions:
          "Judge a spoken quiz answer on meaning, not wording. It may be in any language and may contain transcription slips.",
        criteria: {
          correct: "Covers the meaning of all or nearly all expected key points",
          partly: "Gets some of the idea but misses or confuses an important key point",
          wrong: "Misses the idea, contradicts it, is off topic, or says they don't know",
        },
      },
    },
  });
  const verdict = answers.verdict;
  if (verdict?.type !== "choice" || !(verdict.choice in SCORES)) throw new Error("Prism gave no verdict");
  return { score: SCORES[verdict.choice], confidence: verdict.probabilities[verdict.choice] ?? verdict.confidence };
}
