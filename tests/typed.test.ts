import { expect, it } from "vitest";
import { typedFrom } from "@/lib/api";
import { MAX_TYPED } from "@/lib/config";
import { gradePrompt } from "@/lib/prompts/quiz";

const form = (text?: string) => {
  const f = new FormData();
  if (text !== undefined) f.set("text", text);
  return f;
};

it("takes a typed answer, and leaves recordings to the microphone's path", () => {
  expect(typedFrom(form())).toBeNull();
  expect(typedFrom(form("  हर fact एक जगह \u0000 "))).toBe("हर fact एक जगह");
  expect(typedFrom(form("x".repeat(MAX_TYPED)))).toHaveLength(MAX_TYPED);
  expect(() => typedFrom(form("  "))).toThrow("Write something");
  expect(() => typedFrom(form("x".repeat(MAX_TYPED + 1)))).toThrow("under 600");
});

it("checks an answer's other claims only when there is a source to check them against", () => {
  const input = { question: "q", keyPoints: ["k"], answer: "a", language: "hinglish", score: 2 };
  expect(gradePrompt(input).system).not.toContain("contradicts");
  const { system, user } = gradePrompt({ ...input, source: "It does not make queries faster." });
  expect(system).toContain("contradicts");
  expect(system).toContain("says nothing about a claim, don't comment on it");
  expect(user).toContain("It does not make queries faster.");
});
