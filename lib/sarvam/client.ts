import "server-only";
import { SarvamAIClient } from "sarvamai";

let client: SarvamAIClient | undefined;

/** One shared Sarvam client. The SDK retries 429s and 5xx with backoff. */
export function sarvam(): SarvamAIClient {
  if (!process.env.SARVAM_API_KEY) throw new Error("SARVAM_API_KEY is not set");
  return (client ??= new SarvamAIClient({
    apiSubscriptionKey: process.env.SARVAM_API_KEY,
    // Only set in development, to point at dev/fake-sarvam.mjs.
    ...(process.env.SARVAM_BASE_URL ? { baseUrl: process.env.SARVAM_BASE_URL } : {}),
    maxRetries: 4,
    timeoutInSeconds: 120,
  }));
}
