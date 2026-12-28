/** Who a listener says they are: a face from this list and a first name. */
import { tidy } from "./text";

export const AVATARS = ["owl", "tiger", "elephant", "parrot", "cow", "monkey", "cat", "peacock"] as const;
export type AvatarId = (typeof AVATARS)[number];
export type Me = { name: string; avatar: AvatarId };

export const MAX_NAME = 24;

/** A name that is safe to put in front of someone else: one line, nothing that hides or reverses text. */
export const cleanName = (raw: string) =>
  tidy(raw.replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, "").replace(/\p{Cc}+/gu, " "));

/** Expects a name that has been through `cleanName`. */
export const isName = (name: string) => /[\p{L}\p{N}]/u.test(name) && [...name].length <= MAX_NAME;

/** Reads a stored row. A face this version doesn't know becomes the first one. */
export const meFrom = (row: { name: string; avatar: string } | null | undefined): Me | null =>
  row ? { name: row.name, avatar: AVATARS.find((a) => a === row.avatar) ?? AVATARS[0] } : null;

export type RegisterDay = { date: number; label: string; came: boolean; state: "past" | "today" | "ahead" };

/** This week and the one before it, Monday first, in the listener's own time zone. */
export function register(studied: string[], now: Date): RegisterDay[] {
  const dayOf = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
  const came = new Set(studied.map((s) => dayOf(new Date(s))));
  const today = dayOf(now);
  const start = now.getDate() - ((now.getDay() + 6) % 7) - 7;
  return Array.from({ length: 14 }, (_, i) => {
    // Counting in calendar days, so a clock change can't skip or repeat one.
    const day = new Date(now.getFullYear(), now.getMonth(), start + i, 12);
    const key = dayOf(day);
    return {
      date: day.getDate(),
      label: new Intl.DateTimeFormat("en-IN", { weekday: "long", day: "numeric", month: "long" }).format(day),
      came: came.has(key),
      state: key === today ? "today" : day > now ? "ahead" : "past",
    };
  });
}
