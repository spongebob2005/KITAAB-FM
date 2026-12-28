import type { Score } from "@/lib/srs";

/** How a teacher marks a copy: a tick, a tick struck through for half marks, and a loop back for "do it again". */
const STROKES: Record<Score, string[]> = {
  2: ["M7 27 18 39 42 8"],
  1: ["M7 27 18 39 42 8", "M22 14 38 28"],
  0: ["M38 17A16 16 0 1 0 40 29", "M40 7 39 18 28 17"],
};

export const Mark = ({ score, className = "size-12" }: { score: Score; className?: string }) => (
  <svg viewBox="0 0 48 48" aria-hidden className={`mark shrink-0 text-rani ${className}`} fill="none" stroke="currentColor" strokeWidth={5} strokeLinecap="round" strokeLinejoin="round">
    {STROKES[score].map((d) => (
      <path key={d} d={d} pathLength={1} />
    ))}
  </svg>
);
