import "server-only";
import { sarvam } from "./client";

/**
 * Saaras: turns a spoken answer or doubt into text, in whichever language was spoken.
 * "codemix" keeps English terms in English, which is how people answer.
 */
export async function transcribe(audio: Blob, keyterms: string[] = []): Promise<string> {
  const contentType = audio.type.split(";")[0] || "audio/webm";
  const response = await sarvam().speechToText.transcribe({
    file: {
      data: Buffer.from(await audio.arrayBuffer()),
      filename: contentType.includes("mp4") ? "answer.mp4" : "answer.webm",
      contentType,
    },
    model: "saaras:v4",
    mode: "codemix",
    language_code: "unknown",
    ...(keyterms.length > 0 && { keyterms }),
  });
  return response.transcript.trim();
}

/** English terms worth listening for, such as "normalization" or "primary key". */
export function keytermsFrom(...texts: string[]): string[] {
  const words = texts.join(" ").match(/[A-Za-z][A-Za-z0-9-]{3,}/g) ?? [];
  return [...new Set(words.map((w) => w.toLowerCase()))].slice(0, 50).filter((w) => w.length <= 64);
}
