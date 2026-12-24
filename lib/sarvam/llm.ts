import "server-only";
import { z } from "zod";
import { sarvam } from "./client";

const MODEL = "sarvam-105b";
// The Starter plan stops at 4096 output tokens, and reasoning counts towards them.
const MAX_TOKENS = Number(process.env.SARVAM_MAX_TOKENS ?? 4096);

type Prompt = { system: string; user: string };
type Options = { reasoning?: "low" | "medium"; temperature?: number };
type Message = { role: "system" | "user" | "assistant"; content: string };

async function complete(messages: Message[], options: Options, schema?: { name: string; schema: Record<string, unknown> }) {
  const response = await sarvam().chat.completions({
    model: MODEL,
    messages,
    max_tokens: MAX_TOKENS,
    temperature: options.temperature,
    // null switches reasoning off on sarvam-105b; the SDK's type leaves it out.
    reasoning_effort: options.reasoning ?? (null as unknown as undefined),
    ...(schema && { response_format: { type: "json_schema" as const, json_schema: { ...schema, strict: true } } }),
    stream: false,
  });
  const choice = response.choices[0];
  return { text: choice?.message?.content ?? "", cutOff: choice?.finish_reason === "length" };
}

/** Sarvam 105B: plain text. */
export async function chatText(prompt: Prompt, options: Options = {}): Promise<string> {
  const messages: Message[] = [
    { role: "system", content: prompt.system },
    { role: "user", content: prompt.user },
  ];
  return (await complete(messages, options)).text.trim();
}

/**
 * Sarvam 105B: JSON matching a schema. If the reply doesn't validate, asks once more
 * with the error. `check` covers rules a JSON schema can't express; return what's wrong.
 */
export async function chatJson<T extends z.ZodType>(
  name: string,
  shape: T,
  prompt: Prompt,
  options: Options & { check?: (value: z.infer<T>) => string | null } = {},
): Promise<z.infer<T>> {
  const schema: Record<string, unknown> = { ...z.toJSONSchema(shape) };
  delete schema.$schema;
  const messages: Message[] = [
    { role: "system", content: prompt.system },
    { role: "user", content: prompt.user },
  ];
  let problem = "";
  for (let attempt = 0; attempt < 2; attempt++) {
    const { text, cutOff } = await complete(messages, options, { name, schema });
    const result = parse(shape, text, options.check);
    if ("value" in result) return result.value;
    problem = cutOff ? "The reply was cut off. Make it shorter." : result.problem;
    if (cutOff) options = { ...options, reasoning: undefined }; // leave every token for the answer
    messages.push(
      { role: "assistant", content: text.slice(0, 4000) || "(empty)" },
      { role: "user", content: `That reply was not usable: ${problem}\nReturn the corrected JSON only.` },
    );
  }
  throw new Error(`Sarvam 105B returned an unusable ${name}: ${problem}`);
}

export function parse<T extends z.ZodType>(
  shape: T,
  text: string,
  check?: (value: z.infer<T>) => string | null,
): { value: z.infer<T> } | { problem: string } {
  let json: unknown;
  try {
    json = JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1));
  } catch (e) {
    return { problem: `Invalid JSON (${(e as Error).message})` };
  }
  const result = shape.safeParse(json);
  if (!result.success) return { problem: z.prettifyError(result.error) };
  const issue = check?.(result.data);
  return issue ? { problem: issue } : { value: result.data };
}
