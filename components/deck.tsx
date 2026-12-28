"use client";
import { useEffect, useRef, useState } from "react";

/** Whether any of the element is on screen. True until the browser has looked. */
export function useOnScreen(ref: React.RefObject<HTMLElement | null>) {
  const [seen, setSeen] = useState(true);
  useEffect(() => {
    if (!ref.current) return;
    const watcher = new IntersectionObserver(([entry]) => setSeen(entry.isIntersecting));
    watcher.observe(ref.current);
    return () => watcher.disconnect();
  }, [ref]);
  return seen;
}

/** Paints the page in the tape's colour while its deck is open. */
const Ground = ({ color }: { color?: string }) => (
  <>
    <span data-ground="tape" hidden />
    {color && <style>{`:root{--shell:${color}}`}</style>}
  </>
);

/**
 * A tape recorder: the tape on the left, a display beside it, piano keys below.
 * The keys stay in reach: always at the bottom of a phone, and on wide screens once the deck scrolls away.
 */
export function Deck({
  tape,
  color,
  keys,
  children,
  ref,
  words = false,
}: {
  tape: React.ReactNode;
  color?: string;
  keys: React.ReactNode;
  children: React.ReactNode;
  ref?: React.Ref<HTMLDivElement>;
  /** For the quiz: a smaller tape, more room for the words, and the deck fills the screen when nothing follows it. */
  words?: boolean;
}) {
  const bed = useRef<HTMLDivElement>(null);
  const bedSeen = useOnScreen(bed);
  return (
    // With nothing below the deck, a phone's keys would cover the end of it.
    <div className={`page pb-10 sm:pb-14 max-md:last:pb-32 ${words ? "flex flex-col last:grow" : ""}`}>
      <Ground color={color} />
      <div ref={ref} data-deck className={`deck ${words ? "max-md:grow" : ""}`}>
        <div
          className={`grid gap-x-9 gap-y-4 ${words ? "md:grid-cols-[minmax(0,0.68fr)_minmax(0,1fr)]" : "md:grid-cols-[minmax(0,1.06fr)_minmax(0,1fr)]"}`}
        >
          <div className={`deck-well self-start ${words ? "max-md:mx-auto max-md:w-[min(100%,34svh)]" : ""}`}>{tape}</div>
          <div className="flex min-w-0 flex-col px-1 md:pt-2 md:pr-2">{children}</div>
        </div>
        <div ref={bed} className="deck-bed">
          <div className="deck-keys" data-docked={!bedSeen || undefined}>
            {keys}
          </div>
        </div>
      </div>
    </div>
  );
}

/** The mechanical counter every tape recorder had. */
export const Counter = ({ value }: { value: number }) => (
  <span className="counter" aria-hidden>
    {String(Math.floor(value) % 1000)
      .padStart(3, "0")
      .split("")
      .map((digit, i) => (
        <b key={i}>{digit}</b>
      ))}
  </span>
);
