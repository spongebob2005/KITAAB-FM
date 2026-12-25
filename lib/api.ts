import "server-only";
import { SarvamAIError } from "sarvamai";
import { cookies } from "next/headers";
import { z } from "zod";
import { MAX_TYPED } from "./config";
import { db, rows, type Chapter, type Episode } from "./db";
import { DAYS_COOKIE, MAX_TRAVEL_DAYS, USER_COOKIE, UUID } from "./session";
import { UnusableReply } from "./sarvam/llm";
import { addDays } from "./srs";
import { tidy } from "./text";

/** An error whose message is safe and useful to show the listener. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

/** Plain-language message for anything that can go wrong; details go to the server log. */
export function explain(error: unknown): { status: number; message: string } {
  if (error instanceof ApiError) return { status: error.status, message: error.message };
  if (error instanceof z.ZodError) return { status: 400, message: "Some of the details sent were not valid." };
  console.error(error);
  if (error instanceof UnusableReply) return { status: 502, message: "The script writer sent back something unusable. Try again." };
  if (error instanceof SarvamAIError) {
    if (error.statusCode === 401 || error.statusCode === 403)
      return { status: 502, message: "Sarvam rejected the API key. Check SARVAM_API_KEY on the server." };
    if (error.statusCode === 402) return { status: 502, message: "The Sarvam account is out of credits." };
    if (error.statusCode === 429) return { status: 503, message: "Sarvam is busy right now. Wait a minute and try again." };
    return { status: 502, message: "Sarvam could not finish this request. Try again." };
  }
  if (error instanceof Error && error.message.includes("must be set")) return { status: 500, message: error.message };
  if (error instanceof Error && error.message.startsWith("SARVAM_API_KEY"))
    return { status: 503, message: "Kitaab FM can't make new episodes just yet. Come back soon." };
  return { status: 500, message: "Something broke on our side. Try again." };
}

/** Wraps a route handler so every failure becomes `{ error }` with the right status. */
export function route<A extends unknown[]>(handler: (...args: A) => Promise<Response>) {
  return async (...args: A): Promise<Response> => {
    try {
      return await handler(...args);
    } catch (error) {
      const { status, message } = explain(error);
      return Response.json({ error: message }, { status });
    }
  };
}

export async function currentUser(): Promise<string> {
  const id = (await cookies()).get(USER_COOKIE)?.value ?? "";
  if (!UUID.test(id)) throw new ApiError(401, "Reload the page to start a session.");
  return id;
}

/** The listener's "today". The demo clock can move it forward to show tomorrow's quiz. */
export async function currentTime(): Promise<Date> {
  const days = Number((await cookies()).get(DAYS_COOKIE)?.value ?? 0);
  return addDays(new Date(), Number.isInteger(days) ? Math.min(Math.max(days, 0), MAX_TRAVEL_DAYS) : 0);
}

/** Loads a chapter only if it belongs to this listener. */
export async function ownChapter(id: string): Promise<Chapter> {
  const user = await currentUser();
  if (!UUID.test(id)) throw new ApiError(404, "This chapter doesn't exist.");
  const chapter = await rows<Chapter | null>(db().from("chapters").select().eq("id", id).eq("user_id", user).maybeSingle());
  if (!chapter) throw new ApiError(404, "This chapter doesn't exist, or it was made in another browser.");
  return chapter;
}

export async function ownEpisode(id: string): Promise<{ episode: Episode; chapter: Chapter }> {
  if (!UUID.test(id)) throw new ApiError(404, "This episode doesn't exist.");
  const episode = await rows<Episode | null>(db().from("episodes").select().eq("id", id).maybeSingle());
  if (!episode) throw new ApiError(404, "This episode doesn't exist.");
  return { episode, chapter: await ownChapter(episode.chapter_id) };
}

/** The request's JSON or form, or a clear answer when it's neither. */
export const jsonFrom = (request: Request): Promise<unknown> => request.json().catch(unreadable);
export const formFrom = (request: Request): Promise<FormData> => request.formData().catch(unreadable);
const unreadable = () => {
  throw new ApiError(400, "That request couldn't be read. Reload the page and try again.");
};

/** Reads a recording from a form, rejecting taps too short to hold speech. */
export function recordingFrom(form: FormData): Blob {
  const audio = form.get("audio");
  if (!(audio instanceof Blob) || audio.size < 1000) throw new ApiError(422, "That was too short to hear. Hold the button while you speak.");
  if (audio.size > 4_000_000) throw new ApiError(413, "That recording is too long. Keep it under 30 seconds.");
  return audio;
}

/** What the listener typed instead of speaking, or null when they sent a recording. */
export function typedFrom(form: FormData): string | null {
  const text = form.get("text");
  if (typeof text !== "string") return null;
  const typed = tidy(text);
  if (!typed) throw new ApiError(422, "Write something first.");
  if (typed.length > MAX_TYPED) throw new ApiError(422, `Keep it under ${MAX_TYPED} characters.`);
  return typed;
}

/** How much of each thing one listener, and everyone together, gets for each episode in the daily limit. */
const SHARES = {
  episodes: { mine: 1, everyone: 1 },
  chapters: { mine: 3, everyone: 3 },
  doubts: { mine: 2, everyone: 3 },
  answers: { mine: 4, everyone: 6 },
};

/** The live demo runs on one person's Sarvam credits, so paid work is capped per day. Call this just before spending. */
export async function spend(kind: keyof typeof SHARES) {
  const mine = Number(process.env.DAILY_LIMIT_PER_USER ?? 10) * SHARES[kind].mine;
  const everyone = Number(process.env.DAILY_LIMIT_TOTAL ?? 30) * SHARES[kind].everyone;
  const verdict = await rows<string>(
    db().rpc("spend", { p_kind: kind, p_user: await currentUser(), p_mine: mine, p_everyone: everyone }),
  );
  if (verdict === "mine") throw new ApiError(429, `You've reached today's limit of ${mine} ${kind}. Come back tomorrow.`);
  if (verdict !== "ok") throw new ApiError(429, "Kitaab FM has reached today's limit. Come back tomorrow.");
}
