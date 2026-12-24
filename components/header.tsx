"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { travelTo, useApi, useDaysAhead } from "@/lib/client";
import type { LibraryView } from "@/lib/views";

export function Header() {
  const path = usePathname();
  const ahead = useDaysAhead();
  // The path in the query makes the count refresh after a quiz or a new episode.
  const { data } = useApi<LibraryView>(`/api/library?from=${encodeURIComponent(path)}`);
  const due = data?.chapters.filter((c) => c.dueCount > 0).length ?? 0;
  return (
    <header>
      {ahead > 0 && (
        <div className="bg-ink px-5 py-1.5 text-center text-sm text-paper">
          Demo clock is {ahead} {ahead === 1 ? "day" : "days"} ahead.{" "}
          <button className="link min-h-6" onClick={() => travelTo(0)}>
            Back to today
          </button>
        </div>
      )}
      <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4">
        <Link href="/" className="display text-2xl">
          Kitaab FM
        </Link>
        <nav className="flex items-center gap-1 font-semibold">
          <Link href="/" className="rounded-md px-3 py-2 hover:bg-ink/8 max-sm:hidden" aria-current={path === "/" ? "page" : undefined}>
            New episode
          </Link>
          <Link href="/library" className="rounded-md px-3 py-2 hover:bg-ink/8" aria-current={path === "/library" ? "page" : undefined}>
            Library
            {due > 0 && (
              <span className="ml-2 rounded-full bg-rani px-2 py-0.5 text-sm text-white tabular-nums">
                {due} <span className="max-sm:sr-only">{due === 1 ? "quiz" : "quizzes"} due</span>
              </span>
            )}
          </Link>
        </nav>
      </div>
    </header>
  );
}
