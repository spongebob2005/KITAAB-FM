/** What happens after the tape: the days a question waits, as `schedule` in lib/srs.ts sets them. */
const STOPS = [
  { when: "Today", what: "Listen to the tape. Stop it whenever you have a doubt and ask out loud." },
  { when: "Tomorrow", what: "Up to five spoken questions. Answer in your own words, in any language." },
  { when: "3 days later", what: "What you got right comes back once more. What you missed is back the next day." },
  { when: "7 days later", what: "Right again, so it can wait a week." },
  { when: "21 days later", what: "Remembered. From here it's one quick check every three weeks." },
];

export const RecallBand = () => (
  <section aria-labelledby="recall" className="grow overflow-clip bg-ink pt-[clamp(2.25rem,5vw,4rem)] pb-[clamp(3rem,6vw,5rem)] text-paper [--ring:var(--color-haldi)]">
    <div className="page">
      <h2 id="recall" className="display max-w-[22ch] text-[clamp(1.7rem,3.6vw,2.9rem)]">
        It comes back before you forget it
      </h2>
      <ol className="reel-out mt-[clamp(1.75rem,4vw,3rem)]">
        {STOPS.map((s) => (
          <li key={s.when}>
            <span className="reel-tag">{s.when}</span>
            <p className="mt-3 max-w-[34ch]">{s.what}</p>
          </li>
        ))}
      </ol>
    </div>
  </section>
);
