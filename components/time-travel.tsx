"use client";
import { travelTo, useDaysAhead } from "@/lib/client";

/** Demo control: pretends days have passed, so the recall loop can be seen in one sitting. */
export function TimeTravel({ days = [1, 3, 7] }: { days?: number[] }) {
  const ahead = useDaysAhead();
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="mr-1 opacity-80">Demo clock: skip ahead</span>
      {days.map((d) => (
        <button key={d} className="btn btn-plain px-4" onClick={() => travelTo(ahead + d)}>
          {d === 1 ? "1 day" : `${d} days`}
        </button>
      ))}
    </div>
  );
}
