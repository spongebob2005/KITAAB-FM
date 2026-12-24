import "server-only";
import type { SarvamAI } from "sarvamai";
import { parseMp3 } from "../mp3";
import { limiter } from "../pool";
import { speakable } from "../text";
import { sarvam } from "./client";

// Shared by every episode on this server, so parallel lines don't trip the rate limit.
const slot = limiter(Number(process.env.SARVAM_TTS_CONCURRENCY ?? 4));

/** Bulbul: speaks one line. Returns a clip with its tags removed, ready to play or join. */
export async function speak(text: string, voice: { speaker: string; language: string; pace?: number }) {
  const response = await slot(() =>
    sarvam().textToSpeech.convert({
      model: "bulbul:v3",
      text: speakable(text).slice(0, 2500),
      language_code: voice.language as SarvamAI.TextToSpeechLanguage,
      speaker: voice.speaker as SarvamAI.TextToSpeechSpeaker,
      pace: voice.pace ?? 1,
      enable_preprocessing: true, // reads out numbers and dates properly
      speech_sample_rate: 24000,
      output_audio_codec: "mp3",
    }),
  );
  const { audio, durationMs } = parseMp3(Buffer.from(response.audios[0] ?? "", "base64"));
  if (audio.length === 0) throw new Error("Bulbul returned no audio");
  return { audio, durationMs };
}
