import { DAYS_UNTIL_ASKED, type Box } from "@/lib/srs";

const STAGES: { box: Box; name: string }[] = [
  { box: 1, name: "Daily" },
  { box: 2, name: `${DAYS_UNTIL_ASKED[2]} days` },
  { box: 3, name: `${DAYS_UNTIL_ASKED[3]} days` },
  { box: 4, name: `${DAYS_UNTIL_ASKED[4]} days` },
];

/** One light per question, under how long it now waits before it's asked again. Lights move right as answers stick. */
export function RecallTrack({ questions }: { questions: { idea: string; box: number }[] }) {
  const strong = questions.filter((q) => q.box === 4).length;
  return (
    <div role="img" aria-label={`${strong} of ${questions.length} questions remembered`} className="track max-w-md">
      {STAGES.map(({ box, name }) => (
        <span key={box}>
          <span className="track-dots">
            {questions
              .filter((q) => q.box === box)
              .map((q, i) => (
                <i key={i} title={q.idea} />
              ))}
          </span>
          {name}
        </span>
      ))}
    </div>
  );
}
