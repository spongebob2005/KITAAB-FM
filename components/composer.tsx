"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Cassette, handwriting } from "@/components/cassette";
import { HostPreview, useHostPreview } from "@/components/host-preview";
import { BookIcon, PlayIcon } from "@/components/icons";
import { api, messageOf, seenTapes, useApi } from "@/lib/client";
import {
  LANGUAGES,
  MAX_FILE_BYTES,
  MAX_PAGES,
  MAX_PHOTOS,
  MINUTES,
  SOURCE_LANGUAGES,
  STYLES,
  languageOf,
  styleOf,
  type LanguageId,
  type Minutes,
  type StyleId,
} from "@/lib/config";
import type { ChapterView } from "@/lib/views";

type Source = "file" | "text" | "link";
type Sample = { id: string; title: string; about: string };
type Picked = { files: File[]; pages: number | null };

/** How each pair of hosts sounds. */
const HEARD: Record<StyleId, string> = {
  classroom: "मान लो एक student के 6 courses हैं…",
  chai: "अरे, इतना भी simple नहीं है!",
  exam: "कल paper है, बस ये तीन याद रख।",
};
const choice =
  "relative rounded-2xl ring-[1.5px] ring-soft/60 ring-inset has-checked:bg-haldi has-checked:ring-3 has-checked:ring-ink has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-rani";
const cover = "absolute inset-0 size-full cursor-pointer opacity-0";
const whileReading = (c: ChapterView) => (c.status === "parsing" ? 2000 : null);

export function Composer({ samples, initialChapter }: { samples: Sample[]; initialChapter: string | null }) {
  const router = useRouter();
  const preview = useHostPreview();
  const [language, setLanguage] = useState<LanguageId>("hinglish");
  const [style, setStyle] = useState<StyleId>("classroom");
  const [minutes, setMinutes] = useState<Minutes>(5);
  const [chapterId, setChapterId] = useState(initialChapter);
  const [title, setTitle] = useState(""); // what's written on the tape; empty means the chapter's own title
  const [tapeId, setTapeId] = useState<string>();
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
    setTitle("");
    setError(null);
    window.history.replaceState(null, "", "/");
  };

  const ready = chapter?.status === "ready";
  const make = (text: string) =>
    attempt("Starting your tape…", async () => {
      const name = title.trim() || chapter!.title;
      if (name !== chapter!.title || text.replace(/\r\n/g, "\n") !== chapter!.text)
        await api(`/api/chapters/${chapter!.id}`, { method: "PATCH", json: { title: name, text } });
      const { id } = await api<{ id: string }>("/api/episodes/generate", {
        method: "POST",
        json: { chapterId: chapter!.id, language, style, minutes },
      });
      seenTapes.set(id, { title: name, language, minutes });
      setTapeId(id);
      router.push(`/episode/${id}`);
    });
  const makeButton = (
    <button form="review" className="btn btn-main min-h-14 px-8 text-lg max-md:w-full" disabled={!!busy}>
      <span className="mb-1 size-3.5 shrink-0 rounded-full bg-white" aria-hidden />
      {busy ?? "Make this tape"}
    </button>
  );
  const problem = error && (
    <p role="alert" className="mt-3 font-semibold text-rani-deep wrap-anywhere">
      {error}
    </p>
  );

  return (
    <>
      <div className="page hero">
        <div className="[grid-area:head]">
          <h1 className="display text-[clamp(2.3rem,4.7vw,4.1rem)]">Your chapter, on tape</h1>
          <p className="mt-4 max-w-[34ch] text-lg">
            Two hosts talk it through in your language. Tomorrow, a two-minute voice quiz makes sure it stuck.
          </p>
          <Link
            className="btn btn-plain mt-4"
            href="/listen/sample"
            onClick={() => seenTapes.set("sample", { title: "Database normalization", language: "hinglish", minutes: 5 })}
          >
            <PlayIcon />
            Hear a finished tape
          </Link>
        </div>
        <div className="hero-tape">
          <Cassette
            name={tapeId && `tape-${tapeId}`}
            language={language}
            minutes={minutes}
            title={
              <input
                aria-label="Title on the tape's label"
                maxLength={200}
                autoComplete="off"
                spellCheck={false}
                placeholder={chapter?.title ?? "Write a title here…"}
                value={title}
                onFocus={() => !title && chapter && setTitle(chapter.title)}
                onChange={(e) => setTitle(e.target.value)}
                style={handwriting(title || (chapter?.title ?? "Write a title here…"), 1)}
              />
            }
          />
        </div>
        <section id="chapter" className="mt-7 [grid-area:form] md:min-h-[35rem]">
          <div className="rounded-2xl bg-paper p-5">
            {!chapterId ? (
              <SourceForm title={title} busy={busy} error={error} attempt={attempt} onChapter={open} />
            ) : ready ? (
              <Review key={chapter.id} text={chapter.text} onStartOver={startOver} onSubmit={(text) => void make(text)} />
            ) : (
              <Reading chapter={chapter} error={loadError} onStartOver={startOver} />
            )}
          </div>
          {ready && (
            <div className="mt-4">
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
                {makeButton}
                <p>
                  {styleOf(style).name} in {languageOf(language).name}, {minutes} minutes.{" "}
                  <a className="link" href="#choices">
                    Change
                  </a>
                </p>
              </div>
              {problem}
            </div>
          )}
          {!chapterId && (
            <div className="mt-5">
              <p className="font-semibold">No chapter handy? Try one of ours.</p>
              <ul className="mt-2 grid gap-2 sm:grid-cols-3">
                {samples.map((s) => (
                  <li key={s.id}>
                    <button
                      type="button"
                      className="btn btn-plain size-full flex-col items-start justify-center gap-0 px-3.5 text-left leading-snug"
                      disabled={!!busy}
                      onClick={() =>
                        void attempt("Opening the sample…", async () =>
                          open((await api<{ id: string }>("/api/upload", { method: "POST", json: { kind: "sample", id: s.id } })).id),
                        )
                      }
                    >
                      {s.title}
                      <span className="text-sm font-normal">{s.about}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      </div>

      <fieldset id="choices" aria-labelledby="pick-language" className="min-w-0 border-b-[0.9rem] border-shelf bg-ink pt-7 text-paper">
        <div className="page">
          <h2 id="pick-language" className="display text-[clamp(1.45rem,2.4vw,2rem)]">
            Pick one of {LANGUAGES.length} languages
          </h2>
          <div className="rack">
            {LANGUAGES.map((l) => (
              <label key={l.id} className="spine" style={{ "--shell": l.color } as React.CSSProperties}>
                <input type="radio" name="language" aria-label={l.name} checked={language === l.id} onChange={() => setLanguage(l.id)} />
                <span>
                  {l.native}
                  {l.native !== l.name && <small>{l.name}</small>}
                </span>
              </label>
            ))}
          </div>
        </div>
      </fieldset>

      <div className="grow bg-paper pt-[clamp(2rem,4vw,3.4rem)] pb-14">
        <div className="page grid gap-x-[clamp(2rem,5vw,5rem)] gap-y-10 lg:grid-cols-[minmax(0,3fr)_minmax(0,1fr)]">
          <fieldset className="min-w-0">
            <legend className="display text-[clamp(1.45rem,2.4vw,2rem)]">Who&apos;s on the tape?</legend>
            <div className="mt-4 grid gap-3 md:grid-cols-3 md:gap-4">
              {STYLES.map((s) => (
                <div key={s.id} className={`${choice} flex flex-col items-start p-4 pb-1`}>
                  <label className="block w-full">
                    <input type="radio" name="style" className={cover} checked={style === s.id} onChange={() => setStyle(s.id)} />
                    <span className="block text-xl font-bold">{s.name}</span>
                    <span className="block">{s.blurb}</span>
                    <span className="block font-semibold">
                      <span className="text-rani-deep">{s.hosts.A.name}</span> and <span className="text-indigo">{s.hosts.B.name}</span>
                    </span>
                    <span className="mt-2 block font-hand text-lg leading-normal font-bold text-pen max-md:hidden" lang="hi" aria-hidden>
                      {HEARD[s.id]}
                    </span>
                  </label>
                  <span className="mt-auto">
                    <HostPreview style={s.id} preview={preview} />
                  </span>
                </div>
              ))}
            </div>
          </fieldset>
          <fieldset className="min-w-0">
            <legend className="display text-[clamp(1.45rem,2.4vw,2rem)]">How long?</legend>
            <div className="mt-4 grid grid-cols-3 gap-2 lg:grid-cols-1">
              {MINUTES.map((m) => (
                <label key={m} className={`${choice} flex flex-wrap items-baseline justify-between gap-x-2 px-4 pt-3 pb-2`}>
                  <input type="radio" name="minutes" className={cover} checked={minutes === m} onChange={() => setMinutes(m)} />
                  <span className="display text-xl leading-normal">C-{m}</span>
                  <span>{m} min</span>
                </label>
              ))}
            </div>
          </fieldset>
        </div>
        <div className="page mt-9">
          {ready ? (
            <>
              {makeButton}
              {problem}
            </>
          ) : (
            !chapterId && (
              <a className="btn btn-plain" href="#chapter">
                Add your chapter
              </a>
            )
          )}
        </div>
      </div>
    </>
  );
}

function SourceForm({
  title: written,
  busy,
  error,
  attempt,
  onChapter,
}: {
  title: string;
  busy: string | null;
  error: string | null;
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
    if (files.some((f) => !["application/pdf", "image/jpeg", "image/png"].includes(f.type))) return setProblem("Use a PDF, or JPG or PNG photos.");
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
    const title = written.trim() || (files[0].type === "application/pdf" ? name + (long ? `, pages ${from} to ${to}` : "") : "Photographed pages");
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
          void attempt("Saving the text…", () => send({ kind: "text", title: written, text: form.get("text") }));
        } else if (source === "link") {
          void attempt("Opening the link…", () => send({ kind: "link", url: form.get("url"), language: writtenIn }));
        } else if (picked && !rangeProblem) void attempt("Uploading…", () => sendFiles(picked));
        else setProblem(rangeProblem ?? "Choose a PDF or photos first.");
      }}
    >
      <h2 className="display text-xl leading-normal">Add your chapter</h2>
      <div role="group" aria-label="Where the chapter is" className="mt-2 flex gap-6 border-b border-line">
        {(["file", "text", "link"] as const).map((s) => (
          <button
            key={s}
            type="button"
            aria-pressed={source === s}
            onClick={() => setSource(s)}
            className="-mb-px min-h-11 border-b-4 border-transparent font-semibold whitespace-nowrap text-soft hover:text-ink aria-pressed:border-rani aria-pressed:text-ink"
          >
            {{ file: "PDF or photos", text: "Text", link: "Link" }[s]}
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
              className={`flex min-h-32 cursor-pointer flex-col items-start justify-end gap-0.5 rounded-2xl border-2 border-dashed p-5 has-focus-visible:outline-3 has-focus-visible:outline-indigo ${over ? "border-rani bg-white" : "border-ink/50 hover:border-ink hover:bg-white"}`}
            >
              <input
                type="file"
                multiple
                accept="application/pdf,image/jpeg,image/png"
                className="sr-only"
                onChange={(e) => void pick(e.target.files)}
              />
              <BookIcon className="mb-auto size-9 text-rani" />
              <span className="max-w-full text-lg font-bold wrap-anywhere">
                {picked
                  ? picked.files.length > 1
                    ? `${picked.files.length} photos`
                    : picked.files[0].name
                  : (
                      <>
                        <span className="pointer-coarse:hidden">Drop a chapter here, or choose a file</span>
                        <span className="pointer-fine:hidden">Take photos of the pages, or choose a file</span>
                      </>
                    )}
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
                <p role="status" className="mt-1 min-h-6 text-sm font-semibold text-rani">
                  {rangeProblem}
                </p>
              </fieldset>
            )}
          </>
        )}
        {source === "text" && (
          <label className="block font-semibold">
            Chapter text
            <textarea name="text" required minLength={300} rows={7} className="field mt-1 font-normal" />
          </label>
        )}
        {source === "link" && (
          <label className="block font-semibold">
            Link to an article or a PDF
            <input
              name="url"
              type="url"
              required
              autoComplete="off"
              className="field mt-1 font-normal"
              placeholder="https://example.com/chapter.pdf"
            />
          </label>
        )}
        {source !== "text" && (
          <label className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="font-semibold">The chapter is written in</span>
            <select name="written-in" value={writtenIn} onChange={(e) => setWrittenIn(e.target.value)} className="field w-auto">
              {SOURCE_LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.name}
                </option>
              ))}
            </select>
          </label>
        )}
        {(problem ?? error) && (
          <p role="alert" className="font-semibold text-rani wrap-anywhere">
            {problem ?? error}
          </p>
        )}
        <button className="btn btn-main min-h-14 w-full text-lg sm:w-auto sm:px-10" disabled={!!busy}>
          {busy ?? "Read this chapter"}
        </button>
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
        <h2 className="display text-xl leading-normal">This chapter couldn&apos;t be read</h2>
        <p className="mt-2">{problem}</p>
        <button className="btn btn-plain mt-4" onClick={onStartOver}>
          Add another chapter
        </button>
      </div>
    );
  const { done = 0, total = 0 } = chapter?.progress ?? {};
  return (
    <div>
      <h2 className="display text-xl leading-normal">Reading your chapter</h2>
      <p role="status" className="mt-2 tabular-nums">
        {total > 0 ? `${done} of ${total} pages read` : "Finding the text on each page…"}
      </p>
      <div className="mt-3 h-3 overflow-hidden rounded-full bg-line">
        <div
          className="h-full origin-left bg-rani transition-transform duration-500"
          style={{ transform: `scaleX(${total ? Math.max(done / total, 0.04) : 0.04})` }}
        />
      </div>
      <p className="mt-3 text-soft">Pick your hosts and language while you wait.</p>
    </div>
  );
}

function Review({ text, onStartOver, onSubmit }: { text: string; onStartOver: () => void; onSubmit: (text: string) => void }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    // The sample or button that led here may be far below the heading, most of all on a phone.
    // At once, because this is new content: a glide would still be running when the next page opens.
    if (heading.current && heading.current.getBoundingClientRect().top < 0) heading.current.scrollIntoView({ block: "start", behavior: "instant" });
  }, []);
  return (
    <form
      id="review"
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit(String(new FormData(e.currentTarget).get("text")));
      }}
    >
      <h2 ref={heading} tabIndex={-1} className="display scroll-mt-10 text-xl leading-normal outline-none">
        Check the text
      </h2>
      <p className="text-soft">
        The hosts use only what&apos;s here. Fix anything that was misread, or cut parts you don&apos;t need. Lines that start with ## are headings.
      </p>
      <textarea
        name="text"
        aria-label="Chapter text"
        required
        minLength={300}
        rows={8}
        defaultValue={text}
        className="field mt-3 text-base leading-relaxed"
      />
      <button type="button" className="link min-h-11" onClick={onStartOver}>
        Use a different chapter
      </button>
    </form>
  );
}
