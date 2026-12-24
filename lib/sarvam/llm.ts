import "server-only";
import { z } from "zod";
import { sarvam } from "./client";

const MODEL = "sarvam-105b";
// The Starter plan stops at 4096 output tokens.
const MAX_TOKENS = Number(process.env.SARVAM_MAX_TOKENS ?? 4096);

type Prompt = { system: string; user: string };
type Options = { temperature?: number };
type Message = { role: "system" | "user" | "assistant"; content: string };

async function complete(messages: Message[], options: Options, schema?: { name: string; schema: Record<string, unknown> }) {
  const response = await sarvam().chat.completions({
    model: MODEL,
    messages,
    max_tokens: MAX_TOKENS,
    temperature: options.temperature,
    // Reasoning counts towards max_tokens, and even "low" used 3,500 of 4,096 on an outline,
    // cutting the answer off. null switches it off; the SDK's type leaves that out.
    reasoning_effort: null as unknown as undefined,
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
 * Sarvam 105B: JSON matching a schema. If the reply doesn't validate, asks again with
 * the error, up to three tries in all. `check` covers rules a JSON schema can't express; return what's wrong.
 */
export async function chatJson<T extends z.ZodType>(
  name: string,
  shape: T,
  prompt: Prompt,
  options: Options & { check?: (value: z.infer<T>) => string | null } = {},
): Promise<z.infer<T>> {
  const schema = schemaFor(shape);
  // Strict mode alone sometimes emits blank lines until the tokens run out. Showing the shape prevents it.
  const system = `${prompt.system}\nReturn compact JSON shaped like this, then stop: ${JSON.stringify(skeleton(schema))}`;
  const messages: Message[] = [
    { role: "system", content: system },
    { role: "user", content: prompt.user },
  ];
  let problem = "";
  for (let attempt = 0; attempt < 3; attempt++) {
    const { text, cutOff } = await complete(messages, options, { name, schema });
    const result = parse(shape, text, options.check);
    if ("value" in result) return result.value;
    problem = cutOff ? "The reply was cut off. Make it shorter." : result.problem;
    if (cutOff) {
      // Half an answer only invites the model to carry on with it, so start again.
      messages[1] = { role: "user", content: `${prompt.user}\n\nKeep the reply short and complete.` };
      continue;
    }
    messages.push(
      { role: "assistant", content: text.slice(0, 4000) || "(empty)" },
      { role: "user", content: `That reply was not usable: ${problem}\nReturn the corrected JSON only.` },
    );
  }
  throw new UnusableReply(`Sarvam 105B returned an unusable ${name}: ${problem}`);
}

export class UnusableReply extends Error {}

/** A minimal example of a schema: {"lines":[{"speaker":"A","text":"..."}]}. */
export function skeleton(schema: Record<string, unknown>): unknown {
  if (Array.isArray(schema.enum)) return schema.enum[0];
  if (schema.type === "object") {
    const properties = Object.entries(schema.properties as Record<string, Record<string, unknown>>);
    return Object.fromEntries(properties.map(([key, value]) => [key, skeleton(value)]));
  }
  if (schema.type === "array") return [skeleton(schema.items as Record<string, unknown>)];
  return schema.type === "integer" ? 0 : schema.type === "boolean" ? true : "...";
}

/** Zod writes every integer with bounds of nine quadrillion, which the model may take as a hint. */
export function schemaFor(shape: z.ZodType): Record<string, unknown> {
  const schema: Record<string, unknown> = {
    ...z.toJSONSchema(shape, {
      override: ({ jsonSchema: s }) => {
        if (s.minimum === Number.MIN_SAFE_INTEGER) delete s.minimum;
        if (s.maximum === Number.MAX_SAFE_INTEGER) delete s.maximum;
      },
    }),
  };
  delete schema.$schema;
  return schema;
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
