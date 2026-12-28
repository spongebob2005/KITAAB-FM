"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Cassette } from "@/components/cassette";
import { Deck } from "@/components/deck";
import { TalkKey, useHoldToTalk, VoiceMeter } from "@/components/hold-to-talk";
import { Mark } from "@/components/mark";
import { Reminder } from "@/components/reminder";
import { TimeTravel } from "@/components/time-travel";
import { TypeForm } from "@/components/type-form";
import { api, messageOf, useApi, useDaysAhead } from "@/lib/client";
import { languageOf } from "@/lib/config";
import { addDays, whenDue } from "@/lib/srs";
import type { AnswerView, QuizView } from "@/lib/views";

const SHORT = ["Not yet", "Partly", "Right"] as const;
const VERDICTS = ["Not yet", "Partly right", "Right"] as const;
const heading = "display text-[clamp(1.8rem,4vw,3.3rem)] leading-tight outline-none wrap-anywhere";

export function Quiz({ chapterId }: { chapterId: string }) {
  const { data: quiz, error } = useApi<QuizView>(`/api/quiz/${chapterId}`);
  const ahead = useDaysAhead();
  const [step, setStep] = useState(-1); // -1 is the start screen
  const [answers, setAnswers] = useState<Record<string, AnswerView>>({}); // by question
  const audio = useRef<HTMLAudioElement>(null);
  const [now] = useState(() => new Date());
  const today = addDays(now, ahead);

  function say(url: string | null) {
    if (!audio.current) return;
    audio.current.pause();
    if (!url) return;
    audio.current.src = url;
    audio.current.play().catch(() => {}); // the words are on screen as well
  }

  const total = quiz?.questions.length ?? 0;
  // A played tape is wound to the end. Each answer takes it one step back to the start.
  const tape = {
    title: quiz?.chapter.title ?? "",
    language: quiz?.chapter.language,
    progress: total ? 1 - Math.max(step, 0) / total : 1,
  };

  let body: React.ReactNode;
  if (!quiz) {
    body = (
      <TapeDeck tape={tape} motion={error ? undefined : "rewind"} keys={<span className="key" aria-hidden />}>
        <h1 className={heading}>{error ? "This quiz won't open" : "Rewinding your tape"}</h1>
        <p className="mt-3">{error ?? "Getting your questions ready."}</p>
        {error && (
          <Link className="btn btn-plain mt-5" href="/library">
            Go to your library
          </Link>
        )}
      </TapeDeck>
    );
  } else if (total === 0) {
    body = (
      <TapeDeck
        tape={tape}
        keys={
          <Link className="key" href="/library">
            <span className="pt-1">Go to your library</span>
          </Link>
        }
      >
        <h1 className={heading}>Nothing to recall yet</h1>
        <p className="mt-3 wrap-anywhere">
          {quiz.nextDue
            ? `The next questions on ${quiz.chapter.title} come ${whenDue(quiz.nextDue, today)}. Waiting a little is what makes them stick.`
            : "Questions are written when an episode is made. Make one from this chapter first."}
        </p>
        <div className="mt-4 space-y-3">
          {quiz.nextDue && <Reminder chapterId={chapterId} />}
          <TimeTravel />
        </div>
      </TapeDeck>
    );
  } else if (step < 0) {
    body = (
      <TapeDeck
        tape={tape}
        keys={
          <button
            className="key key-main text-lg"
            onClick={() => {
              setStep(0);
              say(quiz.questions[0].url);
            }}
          >
            <span className="pt-1">Start the quiz</span>
          </button>
        }
      >
        <h1 className={heading}>What stayed with you?</h1>
        <p className="mt-4 max-w-[44ch] text-lg wrap-anywhere md:text-xl md:leading-normal">
          {total} spoken {total === 1 ? "question" : "questions"} on {quiz.chapter.title}. Answer out loud, in any language. Your own words are fine.
        </p>
      </TapeDeck>
    );
  } else if (step < total) {
    const question = quiz.questions[step];
    body = (
      <Question
        key={question.id}
        tape={tape}
        question={question}
        place={<Place step={step} scores={quiz.questions.map((q) => answers[q.id]?.score)} />}
        today={today}
        last={step === total - 1}
        say={say}
        onAnswer={(a) => setAnswers((all) => ({ ...all, [question.id]: a }))}
        onNext={() => {
          setStep(step + 1);
          say(quiz.questions[step + 1]?.url ?? null);
        }}
      />
    );
  } else {
    const given = Object.values(answers);
    const right = given.filter((a) => a.score === 2).length;
    const back = given.length - right;
    body = (
      <>
        <TapeDeck
          tape={tape}
          motion="rewind-once"
          keys={
            <>
              {quiz.dueCount > total && (
                <button className="key key-main" onClick={() => window.location.reload()}>
                  <span className="pt-1">Answer {quiz.dueCount - total} more</span>
                </button>
              )}
              <Link className="key" href="/library">
                <span className="pt-1">Go to your library</span>
              </Link>
            </>
          }
        >
          <FocusedHeading>
            You remembered {right} of {given.length}
          </FocusedHeading>
          <div className="mt-4">
            <Scores scores={quiz.questions.map((q) => answers[q.id]?.score)} />
          </div>
          <p className="mt-4 text-lg">
            {back === 0
              ? "Every one of these moves further out, so you'll hear them less and less often."
              : right === 0
                ? "They all come back tomorrow. Trying to recall is what makes the next time easier."
                : `${back === 1 ? "One idea comes" : `${back} ideas come`} back tomorrow. The rest return in a few days.`}
          </p>
        </TapeDeck>
        <Inlay>
          <Reminder chapterId={chapterId} />
          <h2 className="display mt-6 text-2xl leading-normal">Your answers</h2>
          <ul className="mt-2 max-w-4xl">
            {quiz.questions.map((q) => {
              const score = answers[q.id]?.score;
              return (
                <li key={q.id} className="flex gap-4 border-b-[1.5px] border-rule pt-3 pb-2">
                  <span className="flex w-28 shrink-0 items-start gap-2 font-bold">
                    {score === undefined ? <span className="size-7" /> : <Mark score={score} className="-mt-1 size-7" />}
                    {score === undefined ? "Skipped" : SHORT[score]}
                  </span>
                  <span className="min-w-0 wrap-anywhere">
                    {q.question}
                    {score !== 2 && q.part && (
                      <span className="block">
                        <HearAgain part={q.part} about={q.question} />
                      </span>
                    )}
                  </span>
                </li>
              );
            })}
          </ul>
        </Inlay>
      </>
    );
  }
  return (
    <>
      <audio ref={audio} />
      {body}
    </>
  );
}

/** One column per question: two lights for a right answer, one for a partly right one. The words beside it say the same. */
const Scores = ({ scores, step }: { scores: (number | undefined)[]; step?: number }) => (
  <span aria-hidden className="inline-flex gap-1.5 rounded-lg bg-[#0c1311] p-2">
    {scores.map((score = 0, i) => (
      <span key={i} className={`flex w-7 flex-col gap-[3px] rounded-[2px] ${i === step ? "outline-2 outline-offset-2 outline-paper/70" : ""}`}>
        <i className={`h-1.5 rounded-[1px] ${score > 1 ? "bg-haldi" : "bg-white/20"}`} />
        <i className={`h-1.5 rounded-[1px] ${score > 0 ? "bg-haldi" : "bg-white/20"}`} />
      </span>
    ))}
  </span>
);

const HearAgain = ({ part, about }: { part: NonNullable<QuizView["questions"][number]["part"]>; about: string }) => (
  <Link className="link inline-flex min-h-11 items-center" href={`/episode/${part.episodeId}?part=${part.index}`}>
    Hear this part again<span className="sr-only">: {about}</span>
  </Link>
);

const Place = ({ step, scores }: { step: number; scores: (number | undefined)[] }) => (
  <div className="mb-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
    <p className="font-bold text-soft">
      Question {step + 1} of {scores.length}
    </p>
    <Scores scores={scores} step={step} />
  </div>
);

type Tape = Pick<React.ComponentProps<typeof Cassette>, "title" | "language" | "progress">;

function TapeDeck({
  tape,
  motion,
  keys,
  children,
}: {
  tape: Tape;
  motion?: React.ComponentProps<typeof Cassette>["motion"];
  keys: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <Deck
      words
      color={tape.language ? languageOf(tape.language).color : undefined}
      tape={<Cassette key={tape.progress} {...tape} motion={motion} />}
      keys={keys}
    >
      <div className="min-h-52 md:min-h-[clamp(19rem,calc(100svh-27rem),25rem)]">{children}</div>
    </Deck>
  );
}

const Inlay = ({ children }: { children: React.ReactNode }) => (
  <div className="grow bg-paper pt-[clamp(1.8rem,4vw,3.2rem)] pb-14 text-ink [--ring:var(--color-ink)] max-md:pb-32">
    <div className="page">{children}</div>
  </div>
);

/** The key that was pressed to get here is gone, so the new screen's heading takes the focus. */
function FocusedHeading({ children, className = heading }: { children: React.ReactNode; className?: string }) {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    ref.current?.focus({ preventScroll: true });
    if (ref.current && ref.current.getBoundingClientRect().top < 0) window.scrollTo({ top: 0, behavior: "instant" });
  }, []);
  return (
    <h1 ref={ref} tabIndex={-1} className={className}>
      {children}
    </h1>
  );
}

function Question({
  tape,
  question,
  place,
  today,
  last,
  say,
  onAnswer,
  onNext,
}: {
  tape: Tape;
  question: QuizView["questions"][number];
  place: React.ReactNode;
  today: Date;
  last: boolean;
  say: (url: string | null) => void;
  onAnswer: (answer: AnswerView) => void;
  onNext: () => void;
}) {
  const [answer, setAnswer] = useState<AnswerView | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [typing, setTyping] = useState(false);

  async function run(work: () => Promise<void>) {
    setBusy(true);
    setProblem(null);
    try {
      await work();
    } catch (e) {
      setProblem(messageOf(e));
    } finally {
      setBusy(false);
    }
  }
  const send = (said: Blob | string) =>
    run(async () => {
      const form = new FormData();
      if (typeof said === "string") form.set("text", said);
      else form.set("audio", said, "answer");
      form.set("itemId", question.id);
      const graded = await api<AnswerView>("/api/quiz/answer", { method: "POST", form });
      setAnswer(graded);
      onAnswer(graded);
      say(graded.feedbackUrl);
    });
  const override = (given: AnswerView) =>
    run(async () => {
      const { nextDue } = await api<{ nextDue: string }>("/api/quiz/override", { method: "POST", json: { attemptId: given.attemptId } });
      const trusted: AnswerView = { ...given, score: 2, confidence: null, nextDue };
      setAnswer(trusted);
      onAnswer(trusted);
    });
  const talk = useHoldToTalk({
    onStart: () => {
      setProblem(null);
      setTyping(false);
      say(null);
    },
    onRecorded: (recording) => void send(recording),
  });
  const next = (
    <button className="key key-main" disabled={busy} onClick={onNext}>
      <span className="pt-1">{last ? "See how you did" : "Next question"}</span>
    </button>
  );
  const trouble = (problem ?? talk.problem) && (
    <p role="alert" className="mt-3 font-semibold text-rani wrap-anywhere">
      {problem ?? talk.problem}
    </p>
  );

  if (!answer)
    return (
      <TapeDeck
        tape={tape}
        motion="rewind-once"
        keys={
          problem?.includes("already answered") ? (
            next
          ) : (
            <>
              {question.url && (
                <button className="key" disabled={busy || talk.phase !== "idle"} onClick={() => say(question.url)}>
                  <span className="pt-1">Hear it again</span>
                </button>
              )}
              <TalkKey talk={talk} busy={busy} busyLabel="Checking your answer…">
                Hold and answer
              </TalkKey>
            </>
          )
        }
      >
        {place}
        <FocusedHeading className={`mt-1 leading-snug font-bold outline-none wrap-anywhere ${question.question.length > 110 ? "text-[clamp(1.35rem,2.5vw,2rem)]" : "text-[clamp(1.55rem,3.4vw,2.8rem)]"}`}>
          {question.question}
        </FocusedHeading>
        {talk.phase === "recording" ? (
          <VoiceMeter stream={talk.stream} />
        ) : typing ? (
          <div className="mt-3">
            <TypeForm
              label="Your answer"
              onSend={(text) => {
                setTyping(false);
                void send(text);
              }}
              onCancel={() => setTyping(false)}
            />
          </div>
        ) : (
          !trouble && (
            <p role="status" className="mt-3 text-soft">
              {busy ? "Comparing your answer with the chapter." : "Say what you remember, even if it's only part of it."}
            </p>
          )
        )}
        {!typing && trouble}
        {!typing && !busy && talk.phase === "idle" && !problem?.includes("already answered") && (
          <button
            className="link mt-1 min-h-11"
            onClick={() => {
              setProblem(null);
              talk.clearProblem();
              say(null);
              setTyping(true);
            }}
          >
            Type your answer
          </button>
        )}
      </TapeDeck>
    );
  return (
    <>
      <TapeDeck
        tape={tape}
        keys={
          <>
            {next}
            {answer.score < 2 && (
              <button className="key" disabled={busy} onClick={() => void override(answer)}>
                <span className="pt-1">I think I was right</span>
              </button>
            )}
          </>
        }
      >
        {place}
        <div className="arrive">
          <div className="flex items-center gap-4">
            <Mark score={answer.score} className="size-14 md:size-20" />
            <FocusedHeading>{VERDICTS[answer.score]}</FocusedHeading>
          </div>
          <p className="mt-3 text-lg wrap-anywhere md:text-xl md:leading-normal">{answer.feedback}</p>
        </div>
        <p className="mt-3 text-soft">
          Comes back {whenDue(answer.nextDue, today)}.
          {answer.confidence !== null && ` The grader is ${Math.round(answer.confidence * 100)}% sure of this score.`}
        </p>
        {trouble}
      </TapeDeck>
      <Inlay>
        <h2 className="max-w-3xl text-xl leading-snug font-bold wrap-anywhere">{question.question}</h2>
        <dl className="mt-6 grid gap-x-14 gap-y-6 md:grid-cols-2">
          <div>
            <dt className="font-bold">Your answer</dt>
            <dd className="mt-1 font-hand text-xl leading-normal font-bold text-pen wrap-anywhere">{answer.transcript}</dd>
          </div>
          <div>
            <dt className="font-bold">A full answer covers</dt>
            <dd className="mt-1">
              <ul className="list-disc space-y-1 pl-5">
                {answer.keyPoints.map((k) => (
                  <li key={k}>{k}</li>
                ))}
              </ul>
              {answer.score < 2 && question.part && (
                <p className="mt-2">
                  <HearAgain part={question.part} about={question.question} />
                  {!last && <span className="block text-soft">Your place in the quiz is kept.</span>}
                </p>
              )}
            </dd>
          </div>
        </dl>
      </Inlay>
    </>
  );
}
