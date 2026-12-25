import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { LanguageId, Minutes, Speaker, StyleId } from "./config";
import type { Outline } from "./prompts/podcast";

export type Chapter = {
  id: string;
  user_id: string;
  title: string;
  source_url: string | null;
  source_paths: string[];
  source_lang: string;
  parse_job_id: string | null;
  status: "uploading" | "parsing" | "ready" | "failed";
  error: string | null;
  text: string;
  language: string | null;
  created_at: string;
};
export type EpisodeStatus = "outlining" | "scripting" | "voicing" | "ready" | "failed";
export type Episode = {
  id: string;
  chapter_id: string;
  style: StyleId;
  language: LanguageId;
  minutes: Minutes;
  title: string | null;
  outline_json: Outline | null;
  status: EpisodeStatus;
  error: string | null;
  locked_until: string | null;
  share_id: string | null;
  created_at: string;
};
export type Line = {
  id: string;
  episode_id: string;
  idx: number;
  speaker: Speaker;
  text: string;
  audio_url: string | null;
  duration_ms: number | null;
};
export type QuizItem = {
  id: string;
  chapter_id: string;
  idx: number;
  idea: string;
  kind: "explain" | "example" | "fact";
  question: string;
  key_points: string[];
  language: LanguageId;
  speaker: string;
  audio_url: string | null;
  box: number;
  next_due: string;
};
export type Attempt = {
  id: string;
  quiz_item_id: string;
  transcript: string;
  score: number;
  confidence: number | null;
  feedback: string;
  box_before: number;
  overridden: boolean;
  created_at: string;
};

let client: SupabaseClient | undefined;

/** Server-only client with the service role key. Callers must check ownership themselves. */
export function db(): SupabaseClient {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) throw new Error("SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set");
  return (client ??= createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } }));
}

/** Unwraps a Supabase result, throwing on error so failures are never read as "no rows". */
export async function rows<T>(query: PromiseLike<{ data: unknown; error: { message: string } | null }>): Promise<T> {
  const { data, error } = await query;
  if (error) throw new Error(`Database: ${error.message}`);
  return data as T;
}

const SIGNED_FOR = 12 * 60 * 60;

export async function saveAudio(path: string, audio: Uint8Array | Blob, contentType = "audio/mpeg"): Promise<string> {
  const { error } = await db().storage.from("audio").upload(path, audio, { contentType, upsert: true });
  if (error) throw new Error(`Storage: ${error.message}`);
  return path;
}

/** Temporary links for private clips, keyed by path. */
export async function signAudio(paths: (string | null)[]): Promise<Map<string, string>> {
  const wanted = paths.filter((p): p is string => !!p);
  if (wanted.length === 0) return new Map();
  const { data, error } = await db().storage.from("audio").createSignedUrls(wanted, SIGNED_FOR);
  if (error) throw new Error(`Storage: ${error.message}`);
  return new Map(data.flatMap((d) => (d.path && d.signedUrl ? [[d.path, d.signedUrl] as const] : [])));
}
