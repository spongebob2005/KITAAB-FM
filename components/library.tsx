"use client";
import Link from "next/link";
import { useState } from "react";
import { TimeTravel } from "@/components/time-travel";
import { api, messageOf, useApi } from "@/lib/client";
import { languageOf, styleOf } from "@/lib/config";
import { whenDue } from "@/lib/srs";
import type { LibraryView } from "@/lib/views";

type Chapter = LibraryView["chapters"][number];

export function Library() {
  const { data, error, reload } = useApi<LibraryView>("/api/library");
  return (
    <div className="mx-auto max-w-6xl px-5 pt-8">
      <h1 className="display text-4xl sm:text-5xl">Your library</h1>
      {!data ? (
        <p className="mt-6 text-soft">{error ?? "Opening your shelf"}</p>
      ) : data.chapters.length === 0 ? (
        <div className="mt-6">
          <p>Chapters you add are kept here, with how much of each one you remember.</p>
          <Link className="btn btn-main mt-4" href="/">
            Add your first chapter
          </Link>
        </div>
      ) : (
        <>
          <ul className="mt-8 divide-y-2 divide-line border-y-2 border-line">
            {data.chapters.map((c) => (
              <Row key={c.id} chapter={c} now={new Date(data.now)} onDeleted={reload} />
            ))}
          </ul>
          <div className="mt-8">
            <TimeTravel />
          </div>
        </>
      )}
    </div>
  );
}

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
      return c.episodes.length > 0 ? "Quiz not written yet" : "No episode yet";
  }
}

function Row({ chapter: c, now, onDeleted }: { chapter: Chapter; now: Date; onDeleted: () => void }) {
  const [asking, setAsking] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  return (
    <li className="grid gap-x-10 gap-y-4 py-6 md:grid-cols-[1fr_auto]">
      <div className="min-w-0">
        <h2 className="text-2xl leading-tight font-bold wrap-anywhere">{c.title}</h2>
        <ul className="mt-1">
          {c.episodes.map((e) => (
            <li key={e.id}>
              <Link className="link inline-flex min-h-8 items-center" href={`/episode/${e.id}`}>
                {e.title ?? "Untitled episode"}
              </Link>{" "}
              <span className="text-soft">
                {styleOf(e.style).name}, {languageOf(e.language).name}, {e.minutes} min
                {e.status === "failed" ? ", stopped partway" : e.status !== "ready" ? ", being made" : ""}
              </span>
            </li>
          ))}
        </ul>
        <div className="mt-2 flex flex-wrap items-center gap-x-5 text-base">
          <Link className="link inline-flex min-h-11 items-center" href={`/?chapter=${c.id}`}>
            {c.episodes.length ? "Make another episode" : "Finish setting it up"}
          </Link>
          {asking ? (
            <span className="flex items-center gap-4">
              Delete this chapter, its episodes and quiz?
              <button
                className="link min-h-11 text-rani"
                onClick={() => api(`/api/chapters/${c.id}`, { method: "DELETE" }).then(onDeleted, (e) => setProblem(messageOf(e)))}
              >
                Delete
              </button>
              <button className="link min-h-11" onClick={() => setAsking(false)}>
                Keep it
              </button>
            </span>
          ) : (
            <button className="link min-h-11 text-soft" onClick={() => setAsking(true)} aria-label={`Delete ${c.title}`}>
              Delete
            </button>
          )}
        </div>
        {problem && <p className="text-rani">{problem}</p>}
      </div>
      <div className="flex flex-col items-start gap-3 md:items-end">
        {c.questions.length > 0 && <Signal questions={c.questions} />}
        <p className={c.recall === "due" ? "font-bold" : ""}>{recallText(c, now)}</p>
        {c.recall === "due" && (
          <Link className="btn btn-main" href={`/quiz/${c.id}`}>
            Take the quiz
          </Link>
        )}
      </div>
    </li>
  );
}

/** Reception bars: one per question, taller as it moves through the Leitner boxes. */
function Signal({ questions }: { questions: Chapter["questions"] }) {
  const strong = questions.filter((q) => q.box === 4).length;
  return (
    <div role="img" aria-label={`${strong} of ${questions.length} questions remembered`} className="flex h-12 gap-1.5">
      {questions.map((q, i) => (
        <span
          key={i}
          title={`${q.idea}: ${["asked daily", "every 3 days", "weekly", "remembered"][q.box - 1]}`}
          className="flex w-3.5 items-end overflow-hidden rounded-sm bg-ink/15"
        >
          <span className={`w-full ${q.box === 4 ? "bg-rani" : "bg-ink"}`} style={{ height: `${q.box * 25}%` }} />
        </span>
      ))}
    </div>
  );
}
