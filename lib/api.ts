import "server-only";
import { SarvamAIError } from "sarvamai";
import { cookies } from "next/headers";
import { z } from "zod";
import { db, rows, type Chapter, type Episode } from "./db";
import { DAYS_COOKIE, MAX_TRAVEL_DAYS, USER_COOKIE, UUID } from "./session";
import { UnusableReply } from "./sarvam/llm";
import { addDays } from "./srs";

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

/** Reads a recording from a form, rejecting taps too short to hold speech. */
export function recordingFrom(form: FormData): Blob {
  const audio = form.get("audio");
  if (!(audio instanceof Blob) || audio.size < 1000) throw new ApiError(422, "That was too short to hear. Hold the button while you speak.");
  if (audio.size > 4_000_000) throw new ApiError(413, "That recording is too long. Keep it under 30 seconds.");
  return audio;
}

/** The live demo runs on one person's Sarvam credits, so new work is capped per day. */
export async function checkDailyLimits(kind: "chapters" | "episodes", user: string) {
  const since = addDays(new Date(), -1).toISOString();
  const count = async (query: PromiseLike<{ count: number | null; error: { message: string } | null }>) => {
    const { count, error } = await query;
    if (error) throw new Error(`Database: ${error.message}`);
    return count ?? 0;
  };
  const head = { count: "exact", head: true } as const;
  const [mine, everyone] = await Promise.all(
    kind === "chapters"
      ? [
          count(db().from("chapters").select("id", head).eq("user_id", user).gte("created_at", since)),
          count(db().from("chapters").select("id", head).gte("created_at", since)),
        ]
      : [
          count(db().from("episodes").select("id, chapters!inner(user_id)", head).eq("chapters.user_id", user).gte("created_at", since)),
          count(db().from("episodes").select("id", head).gte("created_at", since)),
        ],
  );
  const perUser = Number(process.env.DAILY_LIMIT_PER_USER ?? 10) * (kind === "chapters" ? 3 : 1);
  const total = Number(process.env.DAILY_LIMIT_TOTAL ?? 150) * (kind === "chapters" ? 3 : 1);
  if (mine >= perUser) throw new ApiError(429, `You've reached today's limit of ${perUser} ${kind}. Come back tomorrow.`);
  if (everyone >= total) throw new ApiError(429, "Kitaab FM has reached today's limit. Come back tomorrow.");
}
