"use client";
import { useEffect, useRef } from "react";

/**
 * The lit dial strip. Children sit above the printed scale and the needle marks `position`
 * (0 to 1). On narrow screens the scale slides under the needle, like a real tuner.
 */
export function DialFace({
  position,
  smooth,
  children,
  minWidth = "44rem",
}: {
  position: number;
  /** How the needle travels: a springy hop between stations, or steady playback. */
  smooth: "tune" | "play";
  children: React.ReactNode;
  minWidth?: string;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const settled = useRef(false);
  useEffect(() => {
    const el = scroller.current;
    if (!el || el.scrollWidth <= el.clientWidth) return;
    const track = el.scrollWidth - 40;
    el.scrollTo({ left: 20 + position * track - el.clientWidth / 2, behavior: settled.current ? "smooth" : "instant" });
    settled.current = true;
  }, [position]);
  return (
    <div className="border-y-4 border-ink bg-haldi">
      <div ref={scroller} className="overflow-x-auto [scrollbar-width:none]">
        <div className="relative mx-auto max-w-6xl px-5" style={{ minWidth }}>
          <div className="relative">
            {children}
            <div className="dial-scale h-6" aria-hidden />
            <div className="pointer-events-none absolute inset-y-0 left-0 w-full" aria-hidden>
              <div
                className="h-full w-full"
                style={{
                  transform: `translateX(${position * 100}%)`,
                  transition: smooth === "tune" ? "transform 450ms var(--ease-tune)" : "transform 260ms linear",
                }}
              >
                <div className="h-full w-1 -translate-x-1/2 bg-rani" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Radio buttons, tuned like stations. */
export function StationPicker<T extends string>({
  legend,
  name,
  stations,
  value,
  onChange,
}: {
  legend: string;
  name: string;
  stations: readonly { id: T; label: string; title: string }[];
  value: T;
  onChange: (id: T) => void;
}) {
  const index = stations.findIndex((s) => s.id === value);
  return (
    <fieldset className="min-w-0">
      <legend className="sr-only">{legend}</legend>
      <DialFace position={(index + 0.5) / stations.length} smooth="tune" minWidth="60rem">
        <div className="grid pt-3 pb-2" style={{ gridTemplateColumns: `repeat(${stations.length}, 1fr)` }}>
          {stations.map((s) => (
            <label
              key={s.id}
              title={s.title}
              className="relative flex min-h-14 items-center justify-center rounded-md text-lg font-medium has-checked:font-extrabold has-focus-visible:outline-3 has-focus-visible:outline-indigo sm:text-xl"
            >
              <input
                type="radio"
                name={name}
                value={s.id}
                checked={s.id === value}
                onChange={() => onChange(s.id)}
                className="sr-only"
                aria-label={s.title}
              />
              {/* The needle passes behind the chosen name. */}
              <span className="z-10 rounded bg-haldi px-1.5">{s.label}</span>
            </label>
          ))}
        </div>
      </DialFace>
    </fieldset>
  );
}
