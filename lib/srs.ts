/** Leitner boxes: a right answer moves a question up, anything less sends it back to box 1. */

export type Box = 1 | 2 | 3 | 4;
export type Score = 0 | 1 | 2;

export const DAYS_UNTIL_ASKED: Record<Box, number> = { 1: 1, 2: 3, 3: 7, 4: 21 };
const DAY_MS = 24 * 60 * 60 * 1000;

export const addDays = (date: Date, days: number) => new Date(date.getTime() + days * DAY_MS);

export function schedule(box: number, score: Score, now: Date): { box: Box; nextDue: Date } {
  const next = (score === 2 ? Math.min(box + 1, 4) : 1) as Box;
  return { box: next, nextDue: addDays(now, DAYS_UNTIL_ASKED[next]) };
}

export type RecallStatus = "none" | "new" | "due" | "learning" | "remembered";

export function recallStatus(
  items: { box: number; next_due: string }[],
  attempted: boolean,
  now: Date,
): RecallStatus {
  if (items.length === 0) return "none";
  if (items.some((i) => new Date(i.next_due) <= now)) return "due";
  if (items.every((i) => i.box === 4)) return "remembered";
  return attempted ? "learning" : "new";
}

/** "tomorrow", "in 3 days". Rounds, because `now` is often a few minutes older than the answer. */
export function whenDue(due: string, now: Date): string {
  const days = (new Date(due).getTime() - now.getTime()) / DAY_MS;
  if (days <= 0) return "now";
  const whole = Math.max(1, Math.round(days));
  return whole === 1 ? "tomorrow" : `in ${whole} days`;
}
