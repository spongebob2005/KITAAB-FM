"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { travelTo, useApi } from "@/lib/client";
import type { LibraryView } from "@/lib/views";

const navLink =
  "rounded-md px-2.5 py-2 decoration-4 underline-offset-[6px] hover:underline hover:decoration-2 aria-[current=page]:underline aria-[current=page]:decoration-4 sm:px-3";

export function Header({ daysAhead }: { daysAhead: number }) {
  const path = usePathname();
  // The path in the query makes the count refresh after a quiz or a new episode.
  const { data } = useApi<LibraryView>(`/api/library?from=${encodeURIComponent(path)}`);
  const due = data?.chapters.filter((c) => c.dueCount > 0) ?? [];
  return (
    <header>
      {daysAhead > 0 && (
        <div className="bg-ink pt-[max(0.375rem,env(safe-area-inset-top))] pb-1.5 text-center text-sm text-paper">
          Demo clock is {daysAhead} {daysAhead === 1 ? "day" : "days"} ahead.{" "}
          <button className="link min-h-6" onClick={() => travelTo(0)}>
            Back to today
          </button>
        </div>
      )}
      <div className="page flex items-center gap-2 py-4">
        <Link href="/" className="display mr-auto text-2xl whitespace-nowrap" translate="no">
          Kitaab FM
        </Link>
        {/* Sits before the links, so they don't move when the count arrives. */}
        {due.length > 0 && !path.startsWith("/quiz") && (
          <Link
            href={due.length === 1 ? `/quiz/${due[0].id}` : "/library"}
            className="rounded-full bg-ink px-3 pt-1.5 pb-1 text-sm leading-5 font-semibold whitespace-nowrap text-paper tabular-nums hover:underline"
          >
            {due.length} <span className="max-sm:sr-only">{due.length === 1 ? "quiz" : "quizzes"} </span>due
          </Link>
        )}
        <nav aria-label="Main" className="flex items-center font-semibold whitespace-nowrap">
          {/* On a phone the home page is where this leads, and on the narrowest ones the name does the same. */}
          <Link
            href="/"
            className={`${navLink} ${path === "/" ? "max-sm:hidden" : "max-[22.4rem]:hidden"}`}
            aria-current={path === "/" ? "page" : undefined}
          >
            New<span className="max-sm:sr-only"> tape</span>
          </Link>
          <Link href="/library" className={navLink} aria-current={path === "/library" ? "page" : undefined}>
            Library
          </Link>
        </nav>
      </div>
    </header>
  );
}
