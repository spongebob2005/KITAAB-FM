/** What the API returns to the browser. */
import type { LanguageId, Minutes, Speaker, StyleId } from "./config";
import type { Chapter, EpisodeStatus } from "./db";
import type { Me } from "./listener";
import type { RecallStatus, Score } from "./srs";

export type ChapterView = Pick<Chapter, "id" | "title" | "status" | "error" | "text"> & {
  progress: { done: number; total: number } | null;
};
export type LineView = {
  id: string;
  idea: number;
  speaker: Speaker;
  text: string;
  url: string | null;
  durationMs: number | null;
};
export type EpisodeView = {
  id: string;
  status: EpisodeStatus;
  error: string | null;
  title: string | null;
  language: LanguageId;
  style: StyleId;
  minutes: Minutes;
  /** Set while anyone with the link can listen. */
  shareId: string | null;
  chapter: { id: string; title: string };
  ideas: { title: string; sources: string[] }[];
  recap: string[];
  lines: LineView[];
  /** Only on a shared tape: who it's from, and whether this listener made it or keeps it. */
  gift?: { from: Me | null; mine: boolean; kept: boolean };
};
export type DoubtView = { id: string; question: string; answer: string; inChapter: boolean; url: string | null };
export type SavedDoubt = Omit<DoubtView, "inChapter">;
export type QuizView = {
  chapter: { id: string; title: string; language: LanguageId | null };
  total: number;
  dueCount: number;
  nextDue: string | null;
  /** `part` is where the tape explains the answer. */
  questions: { id: string; idea: string; question: string; url: string | null; part: { episodeId: string; index: number } | null }[];
};
export type AnswerView = {
  attemptId: string;
  transcript: string;
  score: Score;
  confidence: number | null;
  feedback: string;
  keyPoints: string[];
  feedbackUrl: string | null;
  nextDue: string;
};
export type LibraryView = {
  now: string;
  me: Me | null;
  /** When something was made, asked or answered in the last two weeks, by the real clock. */
  studied: string[];
  /** Tapes from classmates that are still shared. */
  kept: { id: string; title: string; language: LanguageId; minutes: Minutes; from: Me | null }[];
  chapters: {
    id: string;
    title: string;
    status: Chapter["status"];
    recall: RecallStatus;
    dueCount: number;
    nextDue: string | null;
    questions: { idea: string; box: number }[];
    episodes: { id: string; title: string | null; status: EpisodeStatus; language: LanguageId; style: StyleId; minutes: Minutes }[];
  }[];
};
