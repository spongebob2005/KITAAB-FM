// Checks a real SARVAM_API_KEY against every product Kitaab FM uses, and saves a clip
// of each host in dev/out/ so you can judge the voices. Costs a few rupees at most.
// Run: npm run sarvam:check
import { mkdirSync, writeFileSync } from "node:fs";
import { PDFDocument, StandardFonts } from "pdf-lib";
import { SarvamAIClient } from "sarvamai";

if (process.env.SARVAM_BASE_URL) console.log(`Note: SARVAM_BASE_URL is set, so this is testing ${process.env.SARVAM_BASE_URL}, not Sarvam.\n`);
const client = new SarvamAIClient({ apiSubscriptionKey: process.env.SARVAM_API_KEY, baseUrl: process.env.SARVAM_BASE_URL || undefined });
const out = new URL("out/", import.meta.url);
mkdirSync(out, { recursive: true });

let failed = false;
async function check(name, work) {
  const began = Date.now();
  try {
    const detail = await work();
    console.log(`ok    ${name} (${((Date.now() - began) / 1000).toFixed(1)}s): ${detail}`);
  } catch (e) {
    failed = true;
    console.log(`FAIL  ${name}: ${e.statusCode ?? ""} ${JSON.stringify(e.body ?? e.message).slice(0, 300)}`);
  }
}

const LINES = {
  "hi-IN": "सोचो तुम्हारे पास एक hostel का register है, और हर entry में warden का phone number लिखा है।",
  "mr-IN": "समजा तुझ्याकडे hostel चं एक register आहे, आणि प्रत्येक नावापुढे warden चा number लिहिलाय.",
};
const HOSTS = ["roopa", "aayan", "rahul", "ishita", "shreya", "varun"]; // keep in step with lib/config.ts
let clip;

await Promise.all([
  check("Sarvam 105B, JSON without reasoning", async () => {
    const r = await client.chat.completions({
      model: "sarvam-105b",
      messages: [{ role: "user", content: "Explain a primary key in one Hinglish sentence, Hindi words in Devanagari." }],
      reasoning_effort: null,
      max_tokens: 400,
      response_format: {
        type: "json_schema",
        json_schema: { name: "line", strict: true, schema: { type: "object", properties: { text: { type: "string" } }, required: ["text"], additionalProperties: false } },
      },
    });
    return JSON.parse(r.choices[0].message.content).text;
  }),
  check("Sarvam Prism", async () => {
    const r = await client.decisions.create({
      model: "sarvam-prism",
      state: { question: "What does a primary key do?", spoken_answer: "हर row को uniquely identify करता है" },
      questions: { verdict: { type: "choice", instructions: "Judge the answer.", criteria: { correct: "Right", partly: "Partly right", wrong: "Wrong" } } },
    });
    const v = r.answers.verdict;
    return `${v.choice}, ${Math.round(v.probabilities[v.choice] * 100)}%`;
  }),
  check("Document AI", async () => {
    const pdf = await PDFDocument.create();
    pdf.addPage().drawText("Normalization stores each fact in exactly one place.", { x: 50, y: 700, size: 14, font: await pdf.embedFont(StandardFonts.Helvetica) });
    const file = [{ data: await pdf.save(), filename: "check.pdf", contentType: "application/pdf" }];
    const { job_id } = await client.docAi.parse({ file, language: "en-IN", output_format: "md", digital_text: true, auto_orient: true });
    for (let i = 0; i < 30; i++) {
      const s = await client.docAi.getStatus(job_id);
      if (s.status === "failed" || s.status === "rejected") throw new Error(s.error?.message ?? s.status);
      if (s.status.includes("completed")) {
        const r = await client.docAi.getResults(job_id);
        return r.documents.flatMap((d) => d.pages.flatMap((p) => p.blocks.map((b) => `[${b.layout_tag}] ${b.text}`))).join(" ").slice(0, 120);
      }
      await new Promise((resolve) => setTimeout(resolve, 2000));
    }
    throw new Error("still running after a minute");
  }),
  check("Bulbul, then Saaras hearing it back", async () => {
    for (const speaker of HOSTS) {
      await Promise.all(
        Object.entries(LINES).map(async ([language, text]) => {
          const r = await client.textToSpeech.convert({
            model: "bulbul:v3", text, language_code: language, speaker, enable_preprocessing: true, speech_sample_rate: 24000, output_audio_codec: "mp3",
          });
          clip = Buffer.from(r.audios[0], "base64");
          writeFileSync(new URL(`${speaker}-${language}.mp3`, out), clip);
        }),
      );
    }
    const heard = await client.speechToText.transcribe({
      file: { data: clip, filename: "clip.mp3", contentType: "audio/mpeg" }, model: "saaras:v4", mode: "codemix", language_code: "unknown",
    });
    return `${HOSTS.length * 2} clips saved in dev/out/. Saaras heard: ${heard.transcript}`;
  }),
]);
process.exit(failed ? 1 : 0);
