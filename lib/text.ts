/** Turns raw chapter text into clean, numbered passages that prompts can cite. */

export type Block = { text?: string; layout_tag?: string; reading_order?: number };
export type Page = { page_num?: number; blocks?: Block[] };

const FURNITURE = /^(page[-_ ]?)?(header|footer|number)$|^page[-_ ]?(header|footer|number)$/i;
/** Document AI describes pictures in its own words and tags the bibliography. Neither is the chapter. */
const NOT_CHAPTER = /^(image|figure|picture|reference)$/i;
const PAGE_NUMBER = /^\W*(page\s*)?\d{1,4}(\s*(of|\/)\s*\d{1,4})?\W*$/i;
const HEADING = /title|heading/i;

export const wordCount = (text: string) => text.split(/\s+/).filter(Boolean).length;
const CHARS_PER_WORD = 15;
/** Length in words, counting very long words as several, so text without spaces can't pass as one word. */
export const size = (text: string) => Math.max(wordCount(text), Math.ceil(text.length / CHARS_PER_WORD));

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', nbsp: " ", "#39": "'" };

/** Tables arrive as HTML; "a | b" rows are easier for the model to read. */
export function tableToText(html: string): string {
  if (!/<\/?(table|tr|t[dh]|br)\b/i.test(html)) return html;
  return html
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<\/t[dh]>\s*(?=<t[dh])/gi, " | ")
    .replace(/<\/tr>/gi, "\n")
    .replace(/<\/?[a-z][^>]*>/gi, "")
    .replace(/&(amp|lt|gt|quot|nbsp|#39);/g, (_, e: string) => ENTITIES[e])
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .join("\n");
}

/** Joins Document AI blocks, dropping page furniture: headers, footers, page numbers, running titles. */
export function pagesToText(pages: Page[]): string {
  const edgeCounts = new Map<string, number>();
  const ordered = pages.map((p) => {
    const blocks = [...(p.blocks ?? [])]
      .sort((a, b) => (a.reading_order ?? 0) - (b.reading_order ?? 0))
      .filter((b) => {
        const tag = b.layout_tag ?? "";
        return b.text?.trim() && !FURNITURE.test(tag) && !NOT_CHAPTER.test(tag) && !PAGE_NUMBER.test(b.text);
      });
    // A short line opening or closing several pages is a running title the layout model missed.
    const edges = new Set([blocks[0], blocks.at(-1)].map(runningKey));
    for (const e of edges) if (e) edgeCounts.set(e, (edgeCounts.get(e) ?? 0) + 1);
    return blocks;
  });
  return ordered
    .map((blocks) =>
      blocks
        .filter((b, i) => {
          const atEdge = i === 0 || i === blocks.length - 1;
          return !(atEdge && (edgeCounts.get(runningKey(b)) ?? 0) >= 3);
        })
        .map((b) => {
          const text = tableToText(b.text!).trim();
          return HEADING.test(b.layout_tag ?? "") ? `## ${text.replace(/^#+\s*/, "")}` : text;
        })
        .join("\n\n"),
    )
    .filter(Boolean)
    .join("\n\n");
}
/** Ignores digits, so "Keys 41" and "Keys 42" match. Real headings ("Section 2") are never running titles. */
const runningKey = (block?: Block) => {
  if (!block?.text || HEADING.test(block.layout_tag ?? "")) return "";
  const key = block.text.replace(/[\d\W_]+/gu, (m) => (/\p{L}|\p{M}/u.test(m) ? m : " ")).trim().toLowerCase();
  return key.length > 0 && key.length <= 80 ? key : "";
};

export function tidy(text: string): string {
  return text
    .replace(/\r\n?/g, "\n")
    .replace(/\u0000/g, "")
    .toWellFormed() // half an emoji, left by a careless cut, can't be stored
    .replace(/[ \t\u00a0]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** A title on one line, short enough to store. */
export const titleFrom = (raw: string) => tidy(tidy(raw).replace(/\n+/g, " ").slice(0, 200).replace(/[\ud800-\udbff]$/, ""));

/** Splits into passages of roughly `target` words, keeping paragraphs whole where possible. */
export function toPassages(text: string, target = 120): string[] {
  const paragraphs = tidy(text)
    .split(/\n\n+/)
    .flatMap((p) => splitLong(p, target));
  const passages: string[] = [];
  let current: string[] = [];
  let words = 0;
  for (const p of paragraphs) {
    const n = size(p);
    if (words > 0 && words + n > target * 1.5) {
      passages.push(current.join("\n\n"));
      current = [];
      words = 0;
    }
    current.push(p);
    words += n;
  }
  if (current.length) passages.push(current.join("\n\n"));
  return passages;
}

/** Where a long paragraph may be cut, best first. "।" ends sentences in Hindi, Marathi, Bengali and others. */
const CUTS = [
  [/(?<=[.!?।॥])\s+/, " "],
  [/\n+/, "\n"], // lists, poems, tables
  [/\s+/, " "], // transcripts often have no punctuation at all
] as const;

function splitLong(paragraph: string, target: number): string[] {
  if (size(paragraph) <= target * 2) return [paragraph];
  for (const [cut, glue] of CUTS) {
    const parts = paragraph.split(cut);
    if (parts.length === 1) continue;
    const out: string[] = [];
    let current: string[] = [];
    let words = 0;
    for (const part of parts.flatMap((p) => splitLong(p, target))) {
      const n = size(part);
      if (words > 0 && words + n > target) {
        out.push(current.join(glue));
        current = [];
        words = 0;
      }
      current.push(part);
      words += n;
    }
    return [...out, current.join(glue)];
  }
  return paragraph.match(new RegExp(`.{1,${target * CHARS_PER_WORD}}`, "gsu"))!;
}

/** Groups passage numbers into sections of about `target` words. */
export function toSections(passages: string[], target = 1500): number[][] {
  const sections: number[][] = [];
  let words = Infinity;
  passages.forEach((p, i) => {
    const n = size(p);
    if (words + n > target) {
      sections.push([]);
      words = 0;
    }
    sections.at(-1)!.push(i);
    words += n;
  });
  return sections;
}

export const numbered = (passages: string[], which = passages.map((_, i) => i)) =>
  which.map((i) => `[${i}] ${passages[i]}`).join("\n\n");

const STAGE_DIRECTION =
  /[[(（][^\])）]{0,40}\b(laugh(s|ing|ter)?|smil(es|ing)|sigh(s|ing)?|paus(e|es|ing)|chuckl(es?|ing)|music|excited(ly)?|nod(s|ding))\b[^\])）]{0,40}[\])）]/gi;

/** Removes what a voice should not read aloud, and says symbols such as the ones in code as words. */
export function speakable(text: string): string {
  return text
    .replace(STAGE_DIRECTION, "")
    .replace(/\*\*|__|`/g, "")
    .replace(/(?<![\p{L}\p{N}*])([*_])(?=\S)([^*_]+?)(?<=\S)\1(?![\p{L}\p{N}*])/gu, "$2") // *soft* emphasis
    .replace(/(?<=\d)\s*\*\s*(?=\d)/g, " times ")
    .replace(/(?<=\s)\*(?=\s)/g, "star") // SELECT * FROM
    .replace(/(?<=\b[A-Z])#/g, " sharp") // C#
    .replace(/#(?=\d)/g, "number ")
    .replace(/(?<=[\p{L}\p{N}])_+(?=[\p{L}\p{N}])/gu, " ") // student_id
    .replace(/[*_#]+/g, "")
    .replace(/\s*(?:->|→)\s*/g, " to ") // Bulbul can't say an arrow
    .replace(/\s+/g, " ")
    .trim();
}

/** The model still slips on "I understood", the most common reply in these scripts. Only fixes it as an opener. */
export function fixGender(text: string, gender: "female" | "male"): string {
  const [wrong, right] = gender === "male" ? ["गई", "गया"] : ["गया", "गई"];
  return text.replace(new RegExp(`^((?:अच्छा|हाँ|ओह|ठीक है)?[,!।]?\\s*समझ) ${wrong}(?=[\\s,.!?।]|$)`), `$1 ${right}`);
}

export type ScriptLine = { speaker: "A" | "B"; text: string };

/** One Bulbul call per turn: joins back-to-back lines from the same host, within Bulbul's limit. */
export function mergeTurns(lines: ScriptLine[], maxChars = 1200): ScriptLine[] {
  const out: ScriptLine[] = [];
  for (const { speaker, text: raw } of lines) {
    const text = speakable(raw);
    if (!text) continue;
    const last = out.at(-1);
    if (last?.speaker === speaker && last.text.length + text.length < maxChars) last.text += ` ${text}`;
    else out.push({ speaker, text });
  }
  return out;
}
