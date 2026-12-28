"use client";
import Link from "next/link";
import { useState } from "react";
import { Avatar } from "@/components/avatar";
import { Cassette } from "@/components/cassette";
import { PlusIcon } from "@/components/icons";
import { LibraryCard } from "@/components/library-card";
import { RecallTrack } from "@/components/recall-track";
import { TimeTravel } from "@/components/time-travel";
import { api, messageOf, seenTapes, useApi, useMe } from "@/lib/client";
import { languageOf, styleOf } from "@/lib/config";
import { whenDue } from "@/lib/srs";
import type { LibraryView } from "@/lib/views";

type Chapter = LibraryView["chapters"][number];

export function Library() {
  const { data, error, reload } = useApi<LibraryView>("/api/library");
  const saved = useMe();
  const me = saved ?? data?.me;
  return (
    <div className="page grow pt-6 pb-16 sm:pt-10">
      <span data-ground="paper" hidden />
      <h1 className="display text-4xl leading-[1.2] wrap-anywhere sm:text-5xl sm:leading-[1.2]">{me ? `${me.name}’s tapes` : "Your tapes"}</h1>
      {data && <LibraryCard me={me ?? null} library={data} />}
      {!data ? (
        <>
          <p role="status" className="mt-4">
            {error ?? "Opening your shelf…"}
          </p>
          {error && (
            <button className="btn btn-plain mt-4" onClick={reload}>
              Try again
            </button>
          )}
        </>
      ) : data.chapters.length === 0 ? (
        <div className="mt-9">
          <p>Every chapter you record is kept here, with how much of it you remember.</p>
          <div className="shelf mt-6 grid max-w-3xl grid-cols-2 gap-5 sm:grid-cols-3">
            <Gap />
            <Gap />
            <Gap />
          </div>
          <Link className="btn btn-main mt-8" href="/">
            Make your first tape
          </Link>
        </div>
      ) : (
        <>
          {/* With one chapter, the line beside its tapes already says this. */}
          {data.chapters.length > 1 && <p className="mt-8 max-w-[60ch] text-lg">{waiting(data.chapters)}</p>}
          <ul className="mt-8 grid gap-y-14">
            {/* What needs another round today comes first. */}
            {[...data.chapters]
              .sort((a, b) => Number(b.recall === "due") - Number(a.recall === "due"))
              .map((c) => (
                <Row key={c.id} chapter={c} now={new Date(data.now)} onDeleted={reload} />
              ))}
          </ul>
        </>
      )}
      {!!data?.kept.length && <Kept tapes={data.kept} />}
      {!!data?.chapters.length && (
        <div className="mt-12">
          <TimeTravel />
        </div>
      )}
    </div>
  );
}

/** Tapes other people shared, for as long as they share them. */
const Kept = ({ tapes }: { tapes: LibraryView["kept"] }) => (
  <section className="mt-14">
    <h2 className="display text-[clamp(1.45rem,2.4vw,2rem)] leading-[1.3]">From classmates</h2>
    <ul className="shelf mt-4 flex gap-5 overflow-x-auto overscroll-x-contain sm:flex-wrap">
      {tapes.map((t) => (
        <li key={t.id} className="w-[min(15rem,66vw)] shrink-0">
          <Link
            className="group block rounded-lg outline-offset-4"
            href={`/listen/${t.id}`}
            onClick={() => seenTapes.set(t.id, { title: t.title, language: t.language, minutes: t.minutes })}
          >
            <span className="block transition-transform duration-200 ease-out group-hover:-translate-y-1.5">
              <Cassette name={`tape-${t.id}`} title={t.title} language={t.language} minutes={t.minutes} />
            </span>
            <span className="mt-2.5 flex items-center justify-center gap-2 text-sm font-semibold group-hover:underline">
              <Avatar id={t.from?.avatar} className="size-7" />
              <span className="min-w-0 pt-1 wrap-anywhere">
                <span className="sr-only">{t.title}, </span>from {t.from?.name ?? "a classmate"}
              </span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  </section>
);

/** What needs doing today, across every chapter. */
function waiting(chapters: Chapter[]): string {
  const due = chapters.reduce((sum, c) => sum + c.dueCount, 0);
  if (due > 0) return `${due} ${due === 1 ? "question is" : "questions are"} ready for another round today.`;
  return "Nothing to answer today. Questions come back when you're about to forget them.";
}

/** An empty place on the shelf. */
const Gap = ({ children }: { children?: React.ReactNode }) => (
  <span
    aria-hidden
    className="grid aspect-[1000/640] place-items-center rounded-lg border-2 border-dashed border-paper/35 transition-colors duration-200 group-hover:border-paper"
  >
    {children}
  </span>
);

function recallText(c: Chapter, now: Date): string {
  switch (c.recall) {
    case "due":
      return `${c.dueCount} ${c.dueCount === 1 ? "question needs" : "questions need"} another round`;
    case "remembered":
      return "Remembered";
    case "learning":
      return `Sticking. Next round ${whenDue(c.nextDue!, now)}`;
    case "new":
      return `First quiz ${whenDue(c.nextDue!, now)}`;
    case "none":
      if (c.status === "parsing") return "Still being read";
      if (c.status === "failed") return "This chapter couldn't be read";
      return c.episodes.length > 0 ? "Quiz not written yet" : "No episode yet";
  }
}

function Row({ chapter: c, now, onDeleted }: { chapter: Chapter; now: Date; onDeleted: () => void }) {
  const [asking, setAsking] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const remove = () => {
    setDeleting(true);
    setProblem(null);
    api(`/api/chapters/${c.id}`, { method: "DELETE" }).then(onDeleted, (e) => {
      setProblem(messageOf(e));
      setDeleting(false);
    });
  };
  const [problem, setProblem] = useState<string | null>(null);
  return (
    <li className="grid min-w-0 gap-x-10 gap-y-4 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
      <ul className="shelf flex gap-5 overflow-x-auto overscroll-x-contain sm:flex-wrap" aria-label={`Tapes from ${c.title}`}>
        {c.episodes.map((e) => (
          <li key={e.id} className="w-[min(15rem,66vw)] shrink-0">
            <Link
              className="group block rounded-lg outline-offset-4"
              href={`/episode/${e.id}`}
              onClick={() => seenTapes.set(e.id, { title: c.title, language: e.language, minutes: e.minutes })}
            >
              <span className="block transition-transform duration-200 ease-out group-hover:-translate-y-1.5">
                <Cassette name={`tape-${e.id}`} title={c.title} language={e.language} minutes={e.minutes} />
              </span>
              <span className="mt-2.5 block text-center text-sm font-semibold group-hover:underline">
                {e.title && <span className="line-clamp-2 wrap-anywhere">{e.title}</span>}
                <span className={e.title ? "font-normal" : ""}>
                  {styleOf(e.style).name}
                  <span className="sr-only">
                    , {languageOf(e.language).name}, {e.minutes} minutes
                  </span>
                </span>
                {e.status === "failed" ? ", stopped partway" : e.status !== "ready" ? ", being recorded" : ""}
              </span>
            </Link>
          </li>
        ))}
        <li className="w-[min(15rem,66vw)] shrink-0">
          <Link className="group block rounded-lg outline-offset-4" href={`/?chapter=${c.id}`}>
            <Gap>
              <PlusIcon className="size-9" />
            </Gap>
            <span className="mt-2.5 block text-center text-sm font-semibold group-hover:underline">
              {c.episodes.length ? "Make another tape" : "Make its first tape"}
              <span className="sr-only"> from {c.title}</span>
            </span>
          </Link>
        </li>
      </ul>
      <div className="min-w-0">
        <h2 className="display text-[clamp(1.45rem,2.4vw,2rem)] leading-[1.3] wrap-anywhere">{c.title}</h2>
        <p className={`mt-1 mb-3 text-lg ${c.recall === "due" ? "font-bold" : ""}`}>{recallText(c, now)}</p>
        {c.questions.length > 0 && <RecallTrack questions={c.questions} />}
        {c.recall === "due" && (
          <Link className="btn btn-main mt-4 min-h-12 px-6 text-lg" href={`/quiz/${c.id}`}>
            Rewind and recall
          </Link>
        )}
        <div className="flex flex-wrap items-center gap-x-5 text-sm">
          {asking ? (
            <span role="group" aria-label={`Delete ${c.title}?`} className="flex flex-wrap items-center gap-x-5">
              Delete this chapter with its tapes and quiz? This can&apos;t be undone.
              <button className="link min-h-11 text-rani" disabled={deleting} onClick={remove}>
                {deleting ? "Deleting…" : "Delete chapter"}
              </button>
              {/* The Delete button that had focus is gone, so land on the safe choice. */}
              <button className="link min-h-11" autoFocus disabled={deleting} onClick={() => setAsking(false)}>
                Keep it
              </button>
            </span>
          ) : (
            <button className="link min-h-11 text-soft" onClick={() => setAsking(true)} aria-label={`Delete ${c.title}`}>
              Delete
            </button>
          )}
        </div>
        {problem && (
          <p role="alert" className="font-semibold text-rani">
            {problem}
          </p>
        )}
      </div>
    </li>
  );
}
