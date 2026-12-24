// Development only: imitates the Sarvam endpoints Kitaab FM uses, so the app can be
// run and tested without an API key or credits. Replies are canned and voices are tones.
// Run `npm run dev:fake` and set SARVAM_BASE_URL=http://localhost:8787 in .env.local.
import { execFileSync } from "node:child_process";
import { createServer } from "node:http";

const PORT = Number(process.env.PORT ?? 8787);
let FAIL = new Set(); // set with: curl "localhost:8787/fail?names=prism,tts"
const jobs = new Map();
const calls = {};

const tones = new Map();
function tone(hz, seconds) {
  const key = `${hz}/${seconds}`;
  if (!tones.has(key)) {
    const args = ["-v", "error", "-f", "lavfi", "-i", `sine=f=${hz}:d=${seconds}`, "-ar", "24000", "-ac", "1", "-b:a", "64k", "-f", "mp3", "-"];
    tones.set(key, execFileSync("ffmpeg", args).toString("base64"));
  }
  return tones.get(key);
}

const pageText = (n) => `Page ${n} explains normalization. Each fact is stored once, so an update happens in one place. `.repeat(8);

const replies = {
  outline: (user) => {
    const last = Math.max(...[...user.matchAll(/\[(\d+)\]/g)].map((m) => +m[1]));
    const titles = ["Normalization क्यों?", "तीन anomalies", "Functional dependency", "Normal forms, एक-एक करके"];
    return {
      title: "Normalization, समझो चाय के साथ",
      ideas: titles.map((title, i) => ({ title, summary: "A summary.", example: "A hostel register.", passages: [Math.min(i * 2, last), Math.min(i * 2 + 1, last)] })),
      recap: ["हर fact एक ही जगह रखो।", "Redundancy से anomalies आती हैं।", "Key, whole key, nothing but the key."],
    };
  },
  segment: () => ({
    lines: [
      ["A", "सोचो तुम्हारे पास एक hostel का register है, और हर entry में warden का phone number भी लिखा है।"],
      ["B", "रुको, वही number पचास बार क्यों लिखना? ये तो waste है ना?"],
      ["A", "Waste तो है ही, पर असली problem तब आती है जब number बदल जाए।"],
      ["B", "अच्छा! मतलब उनचास जगह बदला, और एक जगह भूल गए?"],
      ["A", "बिल्कुल, इसी को update anomaly कहते हैं। अब table को ही नहीं पता कि सही number कौन सा है।"],
      ["B", "तो हल ये है कि warden का number बस एक ही जगह रखो।"],
    ].map(([speaker, text]) => ({ speaker, text })),
  }),
  quiz: () => ({
    questions: Array.from({ length: 6 }, (_, i) => ({
      idea: i % 4,
      kind: ["explain", "example", "fact"][i % 3],
      question: ["अपने words में बताओ, update anomaly क्या होती है?", "Redundancy का एक example दो।", "3NF में कौन सी dependency हटती है?"][i % 3],
      key_points: ["The same fact is stored in many rows", "Updating only some rows leaves them disagreeing"],
    })),
  }),
  line: () => ({ text: "Primary key हर row की अलग पहचान है।" }),
  grade: (user, system) => {
    const score = Number(system.match(/already been scored (\d)/)?.[1] ?? 1);
    return { score, feedback: ["कोई बात नहीं! Same fact कई rows में हो, तो update अधूरा रह सकता है।", "Almost! ये छूट गया कि duplicates से update में problem क्यों आती है।", "बिल्कुल सही!"][score] };
  },
  doubt: () => ({ in_chapter: true, answer: "अच्छा सवाल! Chapter के हिसाब से 3NF में transitive dependency हटाते हैं, इसलिए warden का number Hostel table में जाता है।" }),
};

const read = async (req) => {
  const chunks = [];
  for await (const c of req) chunks.push(c);
  return Buffer.concat(chunks);
};

let answers = 0;
createServer(async (req, res) => {
  const { pathname, searchParams } = new URL(req.url, "http://x");
  const body = await read(req);
  const send = (value, status = 200) => {
    res.writeHead(status, { "content-type": "application/json" });
    res.end(JSON.stringify(value));
  };
  const count = (name) => (calls[name] = (calls[name] ?? 0) + 1);
  const fails = (name) => FAIL.has(name) && (send({ error: { message: `${name} told to fail`, code: "invalid_request_error" } }, 400), true);

  if (pathname === "/calls") return send(calls);
  if (pathname === "/fail") return send([...(FAIL = new Set((searchParams.get("names") ?? "").split(",").filter(Boolean)))]);
  if (pathname === "/v1/chat/completions") {
    const { messages, response_format: format } = JSON.parse(body);
    const name = format?.json_schema?.name ?? "text";
    count(`chat:${name}`);
    if (fails(name)) return;
    await new Promise((r) => setTimeout(r, 700));
    const user = messages.findLast((m) => m.role === "user").content;
    const content = replies[name] ? JSON.stringify(replies[name](user, messages[0].content)) : "[0, 1] A five line summary.";
    return send({ id: "x", created: 0, model: "sarvam-105b", object: "chat.completion", choices: [{ index: 0, finish_reason: "stop", message: { role: "assistant", content } }] });
  }
  if (pathname === "/text-to-speech") {
    count("tts");
    if (fails("tts")) return;
    const { text, speaker } = JSON.parse(body);
    const hz = 180 + ([...speaker].reduce((n, c) => n + c.charCodeAt(0), 0) % 7) * 45;
    await new Promise((r) => setTimeout(r, 300));
    return send({ request_id: "x", audios: [tone(hz, Math.max(1, Math.round(text.length / 30)))] });
  }
  if (pathname === "/speech-to-text") {
    count("stt");
    return send({ request_id: "x", transcript: "Same data बार-बार लिखने से update करते time mistake हो जाती है", language_code: "hi-IN" });
  }
  if (pathname === "/v2/systemone") {
    count("prism");
    if (fails("prism")) return;
    const choice = ["correct", "partly", "correct", "wrong"][answers++ % 4];
    const probabilities = { correct: 0.05, partly: 0.05, wrong: 0.05, [choice]: 0.9 };
    return send({ model: "sarvam-prism", answers: { verdict: { type: "choice", choice, confidence: 0.85, probabilities } }, usage: { input_tokens: 1, output_tokens: 0 } });
  }
  if (pathname === "/doc-ai/v1/job/parse" || (req.method === "POST" && pathname.startsWith("/doc-ai"))) {
    count("docai");
    const id = `job-${jobs.size + 1}`;
    jobs.set(id, Date.now());
    return send({ job_id: id, status: "pending", run_id: "r" }, 202);
  }
  const job = pathname.match(/\/job\/([^/]+)\/(status|results)$/);
  if (job && jobs.has(job[1])) {
    const done = Math.min(3, Math.floor((Date.now() - jobs.get(job[1])) / 1200));
    const status = done === 3 ? "completed" : "running";
    const usage = { pages_total: 3, pages_processed: done };
    if (job[2] === "status") return send({ job_id: job[1], status, usage, created_at: "", updated_at: "" });
    const pages = [1, 2, 3].map((n) => ({
      page_num: n,
      blocks: [
        { text: "DBMS Unit 3", layout_tag: "header", reading_order: 1 },
        { text: `Section ${n}`, layout_tag: "section-title", reading_order: 2 },
        { text: pageText(n), layout_tag: "paragraph", reading_order: 3 },
        { text: String(n), layout_tag: "page-number", reading_order: 4 },
      ],
    }));
    return send({ type: "digitise", job_id: job[1], status, usage, documents: [{ pages }] });
  }
  console.log("unhandled", req.method, pathname);
  send({ error: { message: "not found" } }, 404);
}).listen(PORT, () => console.log(`Fake Sarvam on http://localhost:${PORT}`));
