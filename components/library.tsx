"use client";
import Link from "next/link";
import { useState } from "react";
import { Cassette } from "@/components/cassette";
import { PlusIcon } from "@/components/icons";
import { TimeTravel } from "@/components/time-travel";
import { api, messageOf, seenTapes, useApi } from "@/lib/client";
import { languageOf, styleOf } from "@/lib/config";
import { whenDue } from "@/lib/srs";
import type { LibraryView } from "@/lib/views";

type Chapter = LibraryView["chapters"][number];

export function Library() {
  const { data, error, reload } = useApi<LibraryView>("/api/library");
  return (
    <div className="page grow pt-6 pb-16 sm:pt-10">
      <span data-ground="paper" hidden />
      <h1 className="display text-4xl sm:text-5xl">Your tapes</h1>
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
        <div className="mt-4">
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
          <ul className="mt-7 grid grid-cols-1 gap-x-8 gap-y-12 lg:grid-cols-2">
            {/* What needs another round today comes first. */}
            {[...data.chapters]
              .sort((a, b) => Number(b.recall === "due") - Number(a.recall === "due"))
              .map((c) => (
                <Row key={c.id} chapter={c} now={new Date(data.now)} onDeleted={reload} />
              ))}
          </ul>
          <div className="mt-12">
            <TimeTravel />
          </div>
        </>
      )}
    </div>
  );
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
    <li className="min-w-0">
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
      <div className="mt-4 space-y-2">
        <h2 className="text-2xl leading-tight font-bold wrap-anywhere">{c.title}</h2>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
          {c.questions.length > 0 && <Levels questions={c.questions} />}
          <p className={c.recall === "due" ? "font-bold" : ""}>{recallText(c, now)}</p>
          {c.recall === "due" && (
            <Link className="btn btn-main" href={`/quiz/${c.id}`}>
              Rewind and recall
            </Link>
          )}
        </div>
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

/** Recording levels: one column per question, with a light for each Leitner box it has reached. */
function Levels({ questions }: { questions: Chapter["questions"] }) {
  const strong = questions.filter((q) => q.box === 4).length;
  return (
    <div role="img" aria-label={`${strong} of ${questions.length} questions remembered`} className="flex gap-1 rounded-lg bg-ink p-2">
      {questions.map((q, i) => (
        <span key={i} title={`${q.idea}: ${["asked daily", "every 3 days", "weekly", "remembered"][q.box - 1]}`} className="flex flex-col gap-[3px]">
          {[4, 3, 2, 1].map((box) => (
            <span key={box} className={`h-1.5 w-4 rounded-[1px] ${q.box < box ? "bg-white/20" : box === 4 ? "bg-level" : "bg-haldi"}`} />
          ))}
        </span>
      ))}
    </div>
  );
}
