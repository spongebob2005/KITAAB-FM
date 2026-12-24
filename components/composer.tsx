"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { StationPicker } from "@/components/tuning-dial";
import { api, messageOf, useApi } from "@/lib/client";
import {
  LANGUAGES,
  MAX_FILE_BYTES,
  MAX_PAGES,
  MAX_PHOTOS,
  MINUTES,
  SOURCE_LANGUAGES,
  STYLES,
  type LanguageId,
  type Minutes,
  type StyleId,
} from "@/lib/config";
import type { ChapterView } from "@/lib/views";

type Source = "file" | "text" | "link";
type Sample = { id: string; title: string; about: string };
type Picked = { files: File[]; pages: number | null };

const STATIONS = LANGUAGES.map((l) => ({ id: l.id, label: l.native, title: l.name }));
const whileReading = (c: ChapterView) => (c.status === "parsing" ? 2000 : null);

export function Composer({ samples, initialChapter }: { samples: Sample[]; initialChapter: string | null }) {
  const router = useRouter();
  const [language, setLanguage] = useState<LanguageId>("hinglish");
  const [style, setStyle] = useState<StyleId>("classroom");
  const [minutes, setMinutes] = useState<Minutes>(5);
  const [chapterId, setChapterId] = useState(initialChapter);
  const { data: chapter, error: loadError } = useApi<ChapterView>(chapterId && `/api/chapters/${chapterId}`, whileReading);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  /** Runs one step, showing `label` while it works and the reason if it fails. */
  async function attempt(label: string, work: () => Promise<void>) {
    setBusy(label);
    setError(null);
    try {
      await work();
    } catch (e) {
      setError(messageOf(e));
      setBusy(null);
    }
  }
  const open = (id: string) => {
    setChapterId(id);
    setBusy(null);
    window.history.replaceState(null, "", `/?chapter=${id}`);
  };
  const startOver = () => {
    setChapterId(null);
    setError(null);
    window.history.replaceState(null, "", "/");
  };

  const reviewing = chapter?.status === "ready";
  return (
    <>
      <div className="mx-auto max-w-6xl px-5 pt-6 pb-8 sm:pt-10">
        <h1 className="display max-w-4xl text-[clamp(2.5rem,7.2vw,5.25rem)]">Tune any chapter to your language</h1>
        <p className="mt-4 max-w-xl text-lg">
          Two hosts talk it through while you commute. Tomorrow, a two-minute voice quiz makes sure it stuck.
        </p>
      </div>
      <StationPicker legend="Episode language" name="language" stations={STATIONS} value={language} onChange={setLanguage} />

      <div className="mx-auto grid max-w-6xl gap-x-14 gap-y-10 px-5 pt-10 lg:grid-cols-[1.35fr_1fr]">
        <section aria-live="polite">
          {!chapterId ? (
            <SourceForm samples={samples} busy={busy} attempt={attempt} onChapter={open} />
          ) : chapter?.status === "ready" ? (
            <Review key={chapter.id} chapter={chapter} onStartOver={startOver} />
          ) : (
            <Reading chapter={chapter} error={loadError} onStartOver={startOver} />
          )}
        </section>

        <section className="space-y-8">
          <fieldset>
            <legend className="text-xl font-bold">Who&apos;s talking?</legend>
            <div className="mt-2 divide-y divide-line border-y border-line">
              {STYLES.map((s) => (
                <label key={s.id} className="flex gap-3 py-3 has-focus-visible:outline-3 has-focus-visible:outline-indigo">
                  <input type="radio" name="style" className="mt-1.5 size-4 shrink-0" checked={style === s.id} onChange={() => setStyle(s.id)} />
                  <span>
                    <span className="font-bold">{s.name}</span>
                    <span className="block text-soft">{s.blurb}</span>
                    <span className="block text-sm font-semibold">
                      <span className="text-rani">{s.hosts.A.name}</span> and <span className="text-indigo">{s.hosts.B.name}</span>
                    </span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend className="text-xl font-bold">How long?</legend>
            <div className="mt-2 flex gap-2">
              {MINUTES.map((m) => (
                <label
                  key={m}
                  className="btn btn-plain flex-1 has-checked:bg-ink has-checked:text-paper has-focus-visible:outline-3 has-focus-visible:outline-indigo"
                >
                  <input type="radio" name="minutes" className="sr-only" checked={minutes === m} onChange={() => setMinutes(m)} />
                  {m} min
                </label>
              ))}
            </div>
          </fieldset>
          {reviewing && (
            <button
              form="review"
              className="btn btn-main min-h-14 w-full text-lg"
              disabled={!!busy}
              // The review form owns the text; it calls back here through the submit event.
              onClick={(e) => {
                e.preventDefault();
                const form = document.getElementById("review") as HTMLFormElement;
                if (!form.reportValidity()) return;
                const edited = Object.fromEntries(new FormData(form)) as { title: string; text: string };
                void attempt("Starting the episode", async () => {
                  if (edited.title !== chapter.title || edited.text.replace(/\r\n/g, "\n") !== chapter.text)
                    await api(`/api/chapters/${chapter.id}`, { method: "PATCH", json: edited });
                  const { id } = await api<{ id: string }>("/api/episodes/generate", {
                    method: "POST",
                    json: { chapterId: chapter.id, language, style, minutes },
                  });
                  router.push(`/episode/${id}`);
                });
              }}
            >
              {busy ?? "Make the episode"}
            </button>
          )}
          {error && (
            <p role="alert" className="font-semibold text-rani">
              {error}
            </p>
          )}
        </section>
      </div>
    </>
  );
}

function SourceForm({
  samples,
  busy,
  attempt,
  onChapter,
}: {
  samples: Sample[];
  busy: string | null;
  attempt: (label: string, work: () => Promise<void>) => Promise<void>;
  onChapter: (id: string) => void;
}) {
  const [source, setSource] = useState<Source>("file");
  const [picked, setPicked] = useState<Picked | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [writtenIn, setWrittenIn] = useState("en-IN");
  const [from, setFrom] = useState(1);
  const [to, setTo] = useState(MAX_PAGES);
  const [over, setOver] = useState(false);

  async function pick(list: FileList | null) {
    const files = [...(list ?? [])];
    setPicked(null);
    setProblem(null);
    if (files.length === 0) return;
    const pdf = files.find((f) => f.type === "application/pdf");
    if (files.some((f) => !["application/pdf", "image/jpeg", "image/png"].includes(f.type)))
      return setProblem("Use a PDF, or JPG or PNG photos.");
    if (pdf && files.length > 1) return setProblem("Add one PDF, or up to 10 photos.");
    if (files.length > MAX_PHOTOS) return setProblem("Add up to 10 photos at a time.");
    if (!pdf) {
      if (files.some((f) => f.size > MAX_FILE_BYTES)) return setProblem("Each photo must be under 20 MB.");
      return setPicked({ files, pages: null });
    }
    const { openPdf } = await import("@/lib/pdf");
    const doc = await openPdf(await pdf.arrayBuffer());
    if (!doc && pdf.size > MAX_FILE_BYTES) return setProblem("This PDF is over 20 MB and can't be split. Try photos of the pages.");
    const pages = doc?.getPageCount() ?? null;
    setFrom(1);
    setTo(Math.min(pages ?? MAX_PAGES, MAX_PAGES));
    setPicked({ files, pages });
  }

  const long = (picked?.pages ?? 0) > MAX_PAGES;
  const rangeProblem =
    long && (from < 1 || to > picked!.pages! || to < from || to - from + 1 > MAX_PAGES)
      ? `Choose up to ${MAX_PAGES} pages, between 1 and ${picked!.pages}.`
      : null;

  async function sendFiles({ files, pages }: Picked) {
    let ready: Blob[] = files;
    if (long && pages) {
      // Cut the chapter out here, so a 400-page textbook never has to be uploaded.
      const { openPdf, slicePdf } = await import("@/lib/pdf");
      const doc = await openPdf(await files[0].arrayBuffer());
      ready = [new Blob([(await slicePdf(doc!, from, to)) as BlobPart], { type: "application/pdf" })];
    }
    if (ready[0].size > MAX_FILE_BYTES) throw new Error("Those pages are over 20 MB. Choose fewer pages.");
    const name = files[0].name.replace(/\.\w+$/, "").replace(/[-_]+/g, " ");
    const title = files[0].type === "application/pdf" ? name + (long ? `, pages ${from} to ${to}` : "") : "Photographed pages";
    const { id, uploads } = await api<{ id: string; uploads: string[] }>("/api/upload", {
      method: "POST",
      json: { kind: "files", title, language: writtenIn, files: ready.map((f) => ({ type: f.type, size: f.size })) },
    });
    const sent = await Promise.all(
      uploads.map((url, i) => fetch(url, { method: "PUT", body: ready[i], headers: { "content-type": ready[i].type } })),
    );
    if (sent.some((r) => !r.ok)) throw new Error("The upload didn't finish. Check your connection and try again.");
    await api("/api/upload/parse", { method: "POST", json: { id } });
    onChapter(id);
  }
  const send = async (json: unknown) => onChapter((await api<{ id: string }>("/api/upload", { method: "POST", json })).id);

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const form = new FormData(e.currentTarget);
        if (source === "text") {
          void attempt("Saving the text", () => send({ kind: "text", title: form.get("title"), text: form.get("text") }));
        } else if (source === "link") {
          void attempt("Opening the link", () => send({ kind: "link", url: form.get("url"), language: writtenIn }));
        } else if (picked && !rangeProblem) void attempt("Uploading", () => sendFiles(picked));
        else setProblem(rangeProblem ?? "Choose a PDF or photos first.");
      }}
    >
      <h2 className="text-xl font-bold">Add your chapter</h2>
      <div role="group" aria-label="Where the chapter is" className="mt-2 flex gap-5 border-b border-line">
        {(["file", "text", "link"] as const).map((s) => (
          <button
            key={s}
            type="button"
            aria-pressed={source === s}
            onClick={() => setSource(s)}
            className="-mb-px min-h-11 border-b-4 border-transparent font-semibold text-soft aria-pressed:border-rani aria-pressed:text-ink"
          >
            {{ file: "PDF or photos", text: "Paste text", link: "Paste a link" }[s]}
          </button>
        ))}
      </div>

      <div className="mt-5 space-y-4">
        {source === "file" && (
          <>
            <label
              onDragOver={(e) => {
                e.preventDefault();
                setOver(true);
              }}
              onDragLeave={() => setOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setOver(false);
                void pick(e.dataTransfer.files);
              }}
              className={`flex min-h-44 cursor-pointer flex-col items-start justify-end rounded-2xl border-2 border-dashed p-5 has-focus-visible:outline-3 has-focus-visible:outline-indigo ${over ? "border-rani bg-white" : "border-ink/50 bg-paper hover:border-ink"}`}
            >
              <input
                type="file"
                multiple
                accept="application/pdf,image/jpeg,image/png"
                className="sr-only"
                onChange={(e) => void pick(e.target.files)}
              />
              <span className="max-w-full text-lg font-bold wrap-anywhere">
                {picked
                  ? picked.files.length > 1
                    ? `${picked.files.length} photos`
                    : picked.files[0].name
                  : "Drop a chapter here, or choose a file"}
              </span>
              <span className="text-soft">
                {picked?.pages
                  ? `${picked.pages} ${picked.pages === 1 ? "page" : "pages"}. Choose another file`
                  : `One PDF, or up to ${MAX_PHOTOS} photos of pages`}
              </span>
            </label>
            {long && (
              <fieldset>
                <legend className="font-semibold">Which pages? Up to {MAX_PAGES} make one episode.</legend>
                <div className="mt-2 flex items-center gap-3">
                  <PageInput label="From page" value={from} max={picked!.pages!} onChange={setFrom} />
                  <span>to</span>
                  <PageInput label="To page" value={to} max={picked!.pages!} onChange={setTo} />
                </div>
                {rangeProblem && <p className="mt-1 text-sm text-rani">{rangeProblem}</p>}
              </fieldset>
            )}
          </>
        )}
        {source === "text" && (
          <>
            <label className="block font-semibold">
              Title
              <input name="title" maxLength={200} className="field mt-1 font-normal" placeholder="Optional" />
            </label>
            <label className="block font-semibold">
              Chapter text
              <textarea name="text" required minLength={300} rows={9} className="field mt-1 font-normal" />
            </label>
          </>
        )}
        {source === "link" && (
          <label className="block font-semibold">
            Link to an article or a PDF
            <input name="url" type="url" required className="field mt-1 font-normal" placeholder="https://" />
          </label>
        )}
        {source !== "text" && (
          <label className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="font-semibold">The chapter is written in</span>
            <select value={writtenIn} onChange={(e) => setWrittenIn(e.target.value)} className="field w-auto">
              {SOURCE_LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.name}
                </option>
              ))}
            </select>
          </label>
        )}
        {problem && (
          <p role="alert" className="font-semibold text-rani">
            {problem}
          </p>
        )}
        <button className="btn btn-main min-h-14 w-full text-lg sm:w-auto sm:px-10" disabled={!!busy}>
          {busy ?? "Read this chapter"}
        </button>
      </div>

      <div className="mt-8">
        <p className="font-semibold">No chapter handy? Try one of ours.</p>
        <ul className="mt-1">
          {samples.map((s) => (
            <li key={s.id}>
              <button
                type="button"
                className="min-h-11 text-left"
                disabled={!!busy}
                onClick={() => void attempt("Opening the sample", () => send({ kind: "sample", id: s.id }))}
              >
                <span className="link">{s.title}</span> <span className="text-soft">({s.about})</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </form>
  );
}

function PageInput({ label, value, max, onChange }: { label: string; value: number; max: number; onChange: (n: number) => void }) {
  return (
    <input
      type="number"
      inputMode="numeric"
      aria-label={label}
      min={1}
      max={max}
      value={value || ""}
      onChange={(e) => onChange(Number(e.target.value))}
      className="field w-24 tabular-nums"
    />
  );
}

function Reading({ chapter, error, onStartOver }: { chapter?: ChapterView; error?: string; onStartOver: () => void }) {
  const failed = chapter?.status === "failed" || chapter?.status === "uploading";
  const problem = failed ? (chapter.error ?? "The upload didn't finish. Add the file again.") : !chapter && error;
  if (problem)
    return (
      <div>
        <h2 className="text-xl font-bold">This chapter couldn&apos;t be read</h2>
        <p className="mt-2">{problem}</p>
        <button className="btn btn-plain mt-4" onClick={onStartOver}>
          Add another chapter
        </button>
      </div>
    );
  const { done = 0, total = 0 } = chapter?.progress ?? {};
  return (
    <div>
      <h2 className="text-xl font-bold">Reading your chapter</h2>
      <p className="mt-2 tabular-nums">{total > 0 ? `${done} of ${total} pages read` : "Finding the text on each page"}</p>
      <div className="mt-3 h-3 overflow-hidden rounded-full bg-paper">
        <div
          className="h-full origin-left bg-rani transition-transform duration-500"
          style={{ transform: `scaleX(${total ? Math.max(done / total, 0.04) : 0.04})` }}
        />
      </div>
      <p className="mt-3 text-soft">Pick your hosts and language while you wait.</p>
    </div>
  );
}

function Review({ chapter, onStartOver }: { chapter: ChapterView; onStartOver: () => void }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus({ preventScroll: true }), []);
  return (
    <form id="review" onSubmit={(e) => e.preventDefault()}>
      <h2 ref={heading} tabIndex={-1} className="text-xl font-bold outline-none">
        Check the text
      </h2>
      <p className="mt-1 text-soft">The hosts use only what&apos;s here. Fix anything that was misread, or cut parts you don&apos;t need.</p>
      <label className="mt-4 block font-semibold">
        Title
        <input name="title" required maxLength={200} defaultValue={chapter.title} className="field mt-1 font-normal" />
      </label>
      <label className="mt-4 block font-semibold">
        Chapter text
        <textarea name="text" required minLength={300} rows={16} defaultValue={chapter.text} className="field mt-1 text-base leading-relaxed font-normal" />
      </label>
      <button type="button" className="link mt-3 min-h-11" onClick={onStartOver}>
        Use a different chapter
      </button>
    </form>
  );
}
