import { execFileSync } from "node:child_process";
import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import { STYLES } from "@/lib/config";
import { parseMp3 } from "@/lib/mp3";
import { limiter, once } from "@/lib/pool";
import { Outline, Segment, checkSegment, languageRules, segmentCheck, segmentPrompt, strayWords } from "@/lib/prompts/podcast";
import { parse, schemaFor, skeleton } from "@/lib/sarvam/llm";
import { addDays, recallStatus, schedule, whenDue } from "@/lib/srs";
import { fixGender, mergeTurns, pagesToText, speakable, tableToText, tidy, titleFrom, toPassages, toSections, wordCount } from "@/lib/text";

const now = new Date("2026-12-25T09:00:00Z");

describe("schedule", () => {
  it("climbs 1 -> 3 -> 7 -> 21 days on right answers", () => {
    expect(schedule(1, 2, now)).toEqual({ box: 2, nextDue: addDays(now, 3) });
    expect(schedule(2, 2, now)).toEqual({ box: 3, nextDue: addDays(now, 7) });
    expect(schedule(3, 2, now)).toEqual({ box: 4, nextDue: addDays(now, 21) });
    expect(schedule(4, 2, now)).toEqual({ box: 4, nextDue: addDays(now, 21) });
  });
  it("sends anything less back to box 1, due tomorrow", () => {
    for (const box of [1, 2, 3, 4])
      for (const score of [0, 1] as const)
        expect(schedule(box, score, now)).toEqual({ box: 1, nextDue: addDays(now, 1) });
  });
});

describe("recallStatus", () => {
  const item = (box: number, days: number) => ({ box, next_due: addDays(now, days).toISOString() });
  it("reports each stage", () => {
    expect(recallStatus([], false, now)).toBe("none");
    expect(recallStatus([item(1, 1)], false, now)).toBe("new");
    expect(recallStatus([item(2, 3), item(1, 0)], true, now)).toBe("due");
    expect(recallStatus([item(2, 3), item(4, 9)], true, now)).toBe("learning");
    expect(recallStatus([item(4, 3), item(4, 9)], true, now)).toBe("remembered");
  });
  it("calls a remembered chapter due again once 21 days pass", () => {
    expect(recallStatus([item(4, -1)], true, now)).toBe("due");
  });
});

describe("whenDue", () => {
  it("says tomorrow for an answer given minutes after the page loaded", () => {
    const answered = new Date(now.getTime() + 5 * 60_000);
    expect(whenDue(schedule(3, 0, answered).nextDue.toISOString(), now)).toBe("tomorrow");
    expect(whenDue(schedule(1, 2, answered).nextDue.toISOString(), now)).toBe("in 3 days");
  });
  it("never calls a future date now", () => {
    expect(whenDue(addDays(now, 0.1).toISOString(), now)).toBe("tomorrow");
    expect(whenDue(now.toISOString(), now)).toBe("now");
  });
});

describe("pagesToText", () => {
  it("drops headers, footers and page numbers, and keeps reading order", () => {
    const text = pagesToText([
      {
        blocks: [
          { text: "Second paragraph.", layout_tag: "paragraph", reading_order: 3 },
          { text: "Normal Forms", layout_tag: "section-title", reading_order: 2 },
          { text: "DBMS Notes", layout_tag: "header", reading_order: 1 },
          { text: "Page 12 of 30", layout_tag: "paragraph", reading_order: 4 },
          { text: "42", layout_tag: "page-number", reading_order: 5 },
        ],
      },
    ]);
    expect(text).toBe("## Normal Forms\n\nSecond paragraph.");
  });
  it("drops a running title the layout model tagged as a paragraph", () => {
    const page = (n: number) => ({
      blocks: [
        { text: `Chapter 3: Keys ${n}`, layout_tag: "paragraph", reading_order: 1 },
        { text: `Body of page ${"abc"[n]}.`, layout_tag: "paragraph", reading_order: 2 },
        { text: `More on page ${"abc"[n]}.`, layout_tag: "paragraph", reading_order: 3 },
      ],
    });
    const text = pagesToText([page(0), page(1), page(2)]);
    expect(text).not.toContain("Chapter 3");
    expect(text).toContain("Body of page a.");
    expect(text).toContain("More on page c.");
  });
  it("leaves out picture descriptions and the bibliography, but keeps captions", () => {
    const blocks = [
      { text: "The image shows a building with a red roof.", layout_tag: "image", reading_order: 1 },
      { text: "Rani ki Vav, Patan", layout_tag: "image-caption", reading_order: 2 },
      { text: "A stepwell has steps.", layout_tag: "paragraph", reading_order: 3 },
      { text: "1. Livingston, M. (2002). Steps to Water.", layout_tag: "reference", reading_order: 4 },
    ];
    expect(pagesToText([{ blocks }])).toBe("Rani ki Vav, Patan\n\nA stepwell has steps.");
  });
  it("keeps numbered headings that open every page", () => {
    const pages = [1, 2, 3].map((n) => ({
      blocks: [
        { text: `Section ${n}`, layout_tag: "section-title", reading_order: 1 },
        { text: `Body ${"abc"[n - 1]}.`, layout_tag: "paragraph", reading_order: 2 },
      ],
    }));
    expect(pagesToText(pages)).toContain("## Section 2");
  });
  it("keeps a numbered fact that is not a page number", () => {
    expect(pagesToText([{ blocks: [{ text: "1947 changed everything", layout_tag: "paragraph" }] }])).toContain("1947");
  });
  it("turns HTML tables into rows and leaves inequalities alone", () => {
    expect(tableToText("<table><tr><th>Roll</th><th>Name</th></tr><tr><td>1</td><td>A &amp; B</td></tr></table>")).toBe(
      "Roll | Name\n1 | A & B",
    );
    expect(tableToText("if a < b and c > d")).toBe("if a < b and c > d");
  });
});

describe("passages", () => {
  const paragraph = (n: number) => Array.from({ length: n }, (_, i) => `w${i}`).join(" ") + ".";
  it("keeps every word", () => {
    const text = [40, 300, 90, 10, 600].map(paragraph).join("\n\n");
    expect(wordCount(toPassages(text).join(" "))).toBe(wordCount(text));
  });
  it("splits one long Hindi paragraph at the danda", () => {
    const text = Array(60).fill("यह एक छोटा वाक्य है।").join(" ");
    const passages = toPassages(text);
    expect(passages.length).toBeGreaterThan(1);
    expect(passages.every((p) => p.endsWith("।"))).toBe(true);
  });
  it("covers each passage exactly once across sections", () => {
    const passages = toPassages(Array(40).fill(paragraph(110)).join("\n\n"));
    const sections = toSections(passages);
    expect(sections.flat()).toEqual(passages.map((_, i) => i));
    expect(sections.length).toBeGreaterThan(1);
  });
});

describe("script lines", () => {
  it("merges back-to-back turns and drops empty ones", () => {
    expect(
      mergeTurns([
        { speaker: "A", text: "नमस्ते!" },
        { speaker: "A", text: "आज का topic है **keys**." },
        { speaker: "B", text: "(laughs)" },
        { speaker: "B", text: "Keys?" },
      ]),
    ).toEqual([
      { speaker: "A", text: "नमस्ते! आज का topic है keys." },
      { speaker: "B", text: "Keys?" },
    ]);
  });
  it("matches 'I understood' to the host, only as an opener", () => {
    expect(fixGender("समझ गई, पर क्यों?", "male")).toBe("समझ गया, पर क्यों?");
    expect(fixGender("अच्छा, समझ गया।", "female")).toBe("अच्छा, समझ गई।");
    expect(fixGender("वो समझ गई थी", "male")).toBe("वो समझ गई थी");
  });
  it("keeps ordinary brackets", () => {
    expect(speakable("Primary key (unique)")).toBe("Primary key (unique)");
  });
});

describe("parse", () => {
  const shape = z.object({ n: z.number() });
  it("reads JSON inside a code fence", () => {
    expect(parse(shape, '```json\n{"n": 2}\n```')).toEqual({ value: { n: 2 } });
  });
  it("explains what is wrong", () => {
    expect(parse(shape, "sorry")).toHaveProperty("problem");
    expect(parse(shape, '{"n": "x"}')).toHaveProperty("problem");
    expect(parse(shape, '{"n": 1}', () => "too small")).toEqual({ problem: "too small" });
  });
});

it("shows the model the shape of the reply", () => {
  expect(skeleton(schemaFor(Segment))).toEqual({ lines: [{ speaker: "A", text: "..." }] });
});

it("sends the model a schema without absurd integer bounds", () => {
  const json = JSON.stringify(schemaFor(Outline));
  expect(json).not.toContain(String(Number.MAX_SAFE_INTEGER));
  expect(json).toContain('"minimum":0');
  expect(json).toContain('"additionalProperties":false');
});

describe("mp3", () => {
  const clip = (seconds: number, rate: string) =>
    new Uint8Array(
      execFileSync("ffmpeg", ["-v", "error", "-f", "lavfi", "-i", `sine=d=${seconds}`, "-ar", rate, "-ac", "1", "-b:a", "64k", "-f", "mp3", "-"]),
    );
  it.each(["24000", "44100"])("times a clip at %s Hz", (rate) => {
    expect(parseMp3(clip(2, rate)).durationMs / 1000).toBeCloseTo(2, 0);
  });
  it("joins clips into one file of the combined length", () => {
    const parts = [clip(1, "24000"), clip(2, "24000")].map(parseMp3);
    const joined = parseMp3(new Uint8Array(Buffer.concat(parts.map((p) => p.audio))));
    expect(joined.durationMs).toBe(parts[0].durationMs + parts[1].durationMs);
  });
  it("returns nothing for data that isn't MP3", () => {
    expect(parseMp3(new Uint8Array([1, 2, 3])).audio.length).toBe(0);
  });
});

it("limiter never exceeds its limit and finishes everything", async () => {
  const run = limiter(3);
  let active = 0;
  let peak = 0;
  const done = await Promise.all(
    Array.from({ length: 20 }, (_, i) =>
      run(async () => {
        peak = Math.max(peak, ++active);
        await new Promise((r) => setTimeout(r, 2));
        active--;
        if (i === 5) throw new Error("one failure must not leak a slot");
        return i;
      }).catch(() => -1),
    ),
  );
  expect(peak).toBe(3);
  expect(done).toHaveLength(20);
});

it("gives every pair of hosts two clearly different voices", () => {
  for (const { hosts } of STYLES) {
    expect(hosts.A.voice).not.toBe(hosts.B.voice);
    expect(hosts.A.gender).not.toBe(hosts.B.gender);
  }
});

it("keeps schema.sql identical to the migrations put together", () => {
  const migrations = readdirSync("supabase/migrations").sort();
  const all = migrations.map((file) => readFileSync(`supabase/migrations/${file}`, "utf8")).join("\n");
  expect(readFileSync("supabase/schema.sql", "utf8")).toBe(all);
});

describe("segmentPrompt", () => {
  const outline = {
    title: "Keys",
    ideas: ["One", "Two"].map((title) => ({ title, summary: "s", example: "e", passages: [0] })),
    recap: ["a", "b", "c"],
  };
  const write = (language: string, index: number) =>
    segmentPrompt({ outline, index, passages: ["p"], style: "classroom", language, minutes: 5 });
  it("gives Marathi grammar without phrases the hosts could repeat", () => {
    const { system } = write("marathi", 0);
    expect(system).toContain("masculine forms, with verb endings as in मी पोहतो");
    expect(system).not.toContain("विचार करत");
  });
  it("never leaves an arrow for the voice to read", () => {
    expect(speakable("RollNo -> HostelName → WardenPhone असा chain")).toBe("RollNo to HostelName to WardenPhone असा chain");
  });
  it("puts arrows from the source into words", () => {
    const { user } = segmentPrompt({ outline, index: 0, passages: ["RollNo -> Name"], style: "classroom", language: "marathi", minutes: 5 });
    expect(user).toContain("RollNo leads to Name");
  });
  it("sends back a script that copies the tone sample", () => {
    const script = (text: string) => ({
      lines: ["A", "B", "A", "B"].map((speaker, i) => ({ speaker: speaker as "A" | "B", text: i === 2 ? text : `Line ${i}` })),
    });
    expect(checkSegment(script("बघ, pressure cooker मध्ये पाणी शंभर degree ला उकळत नाही, म्हणून डाळ शिजते."))).toContain("copied");
    expect(checkSegment(script("बघ, pressure cooker मध्ये भात लवकर होतो."))).toBeNull();
  });
  it("notices words in another language's script", () => {
    const line = (text: string) => ({ lines: [{ speaker: "B" as const, text }] });
    // From a real Bengali tape: "এমনি" came back in Odia letters.
    expect(strayWords(line("কিন্তু কেন ଏମିତି করতে হবে?"), "bengali", "")).toContain("ଏମିତି");
    expect(strayWords(line("কিন্তু কেন normalization করতে হবে? π, 1NF। 👍"), "bengali", "")).toBeNull();
    expect(strayWords(line("देखो, normalization क्यों?"), "hinglish", "")).toBeNull();
    // A word the chapter itself quotes is meant to be there.
    expect(strayWords(line("মানে सत्यमेव जयते।"), "bengali", "The motto is सत्यमेव जयते.")).toBeNull();
  });
  it("sends a stray word back once, then lets the tape go on", () => {
    const lines = ["ক", "ଏମିତି", "খ", "গ"].map((text, i) => ({ speaker: i % 2 ? ("B" as const) : ("A" as const), text }));
    const check = segmentCheck("bengali", "");
    expect(check({ lines })).toContain("wrong script");
    expect(check({ lines })).toBeNull();
    expect(check({ lines: lines.slice(0, 2) })).toContain("longer");
  });
  it("asks for spoken Tamil, not the written kind", () => {
    expect(languageRules("tamil")).toContain("இருக்கணும்");
    expect(languageRules("bengali")).not.toContain("இருக்கணும்");
    for (const language of ["tamil", "kannada", "bengali"]) expect(write(language, 0).system).toContain("Match the tone");
  });
  it("says goodbye only at the end", () => {
    expect(write("marathi", 1).user).toContain("signs off");
    expect(write("marathi", 0).user).not.toContain("signs off");
  });
});

describe("awkward input", () => {
  it("splits long text that has no full stops, or no spaces", () => {
    const transcript = "so today we talk about habits and why they matter ".repeat(1500);
    const list = Array.from({ length: 2000 }, (_, i) => `item ${i} is something small`).join("\n");
    for (const text of [transcript, list, "अ".repeat(50_000)]) {
      const passages = toPassages(text);
      expect(Math.max(...passages.map(wordCount))).toBeLessThanOrEqual(240);
      expect(Math.max(...passages.map((p) => p.length))).toBeLessThanOrEqual(3600);
      expect(passages.join("").replace(/\s/g, "")).toBe(text.replace(/\s/g, ""));
    }
  });
  it("says code symbols instead of swallowing them", () => {
    expect(speakable("student_id column")).toBe("student id column");
    expect(speakable("C# और C++ में")).toBe("C sharp और C++ में");
    expect(speakable("SELECT * FROM t, 2*3, rule #1")).toBe("SELECT star FROM t, 2 times 3, rule number 1");
    expect(speakable("## **bold** और _soft_, *यह* भी")).toBe("bold और soft, यह भी");
  });
  it("drops stage directions but keeps real brackets", () => {
    expect(speakable("(laughs) हाँ [music fades] (nodding) चलो")).toBe("हाँ चलो");
    expect(speakable("a tree (nodes and edges) and (musical chairs)")).toBe("a tree (nodes and edges) and (musical chairs)");
  });
  it("makes text and titles safe to store", () => {
    expect(tidy("a\u0000b \ud83d")).toBe("ab \ufffd");
    const title = titleFrom("x".repeat(199) + "😀 more\nlines");
    expect(title).toBe("x".repeat(199));
    expect(titleFrom(" two\n lines ")).toBe("two lines");
  });
  it("shares one run between simultaneous callers, then forgets it", async () => {
    let runs = 0;
    const task = async () => ++runs;
    expect(await Promise.all([once("a", task), once("a", task), once("b", task)])).toEqual([1, 1, 2]);
    expect(await once("a", task)).toBe(3);
    await expect(once("c", () => Promise.reject(new Error("no")))).rejects.toThrow("no");
    expect(await once("c", task)).toBe(4);
  });
});
