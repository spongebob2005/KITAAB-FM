"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { HoldToTalk } from "@/components/hold-to-talk";
import { TimeTravel } from "@/components/time-travel";
import { api, messageOf, useApi, useDaysAhead } from "@/lib/client";
import { addDays, whenDue } from "@/lib/srs";
import type { AnswerView, QuizView } from "@/lib/views";

const VERDICTS = ["Not yet", "Partly right", "Right"] as const;

export function Quiz({ chapterId }: { chapterId: string }) {
  const { data: quiz, error } = useApi<QuizView>(`/api/quiz/${chapterId}`);
  const ahead = useDaysAhead();
  const [step, setStep] = useState(-1); // -1 is the start screen
  const [answers, setAnswers] = useState<AnswerView[]>([]);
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

  let body: React.ReactNode;
  if (!quiz) {
    body = error ? <p>{error}</p> : <p className="text-soft">Getting your questions ready</p>;
  } else if (quiz.questions.length === 0) {
    body = (
      <>
        <h1 className="display text-4xl sm:text-5xl">Nothing to recall yet</h1>
        <p className="mt-4 max-w-prose">
          {quiz.nextDue
            ? `The next questions on ${quiz.chapter.title} come ${whenDue(quiz.nextDue, today)}. Waiting a little is what makes them stick.`
            : "Questions are written when an episode is made. Make one from this chapter first."}
        </p>
        <div className="mt-6">
          <TimeTravel />
        </div>
      </>
    );
  } else if (step < 0) {
    body = (
      <>
        <h1 className="display text-4xl sm:text-5xl">What stayed with you?</h1>
        <p className="mt-4 max-w-prose">
          {quiz.questions.length} spoken {quiz.questions.length === 1 ? "question" : "questions"} on {quiz.chapter.title}. Answer out loud, in any
          language. Your own words are fine.
        </p>
        <button
          className="btn btn-main mt-6 min-h-14 px-10 text-lg"
          onClick={() => {
            setStep(0);
            say(quiz.questions[0].url);
          }}
        >
          Start the quiz
        </button>
      </>
    );
  } else if (step < quiz.questions.length) {
    const question = quiz.questions[step];
    body = (
      <Question
        key={question.id}
        question={question}
        place={`Question ${step + 1} of ${quiz.questions.length}`}
        today={today}
        last={step === quiz.questions.length - 1}
        say={say}
        onAnswer={(a) => setAnswers((all) => [...all.filter((x) => x.attemptId !== a.attemptId), a])}
        onNext={() => {
          setStep(step + 1);
          say(quiz.questions[step + 1]?.url ?? null);
        }}
      />
    );
  } else {
    const right = answers.filter((a) => a.score === 2).length;
    const back = answers.length - right;
    body = (
      <>
        <h1 className="display text-4xl sm:text-5xl">
          You remembered {right} of {answers.length}
        </h1>
        <p className="mt-4 max-w-prose">
          {back === 0
            ? "Every one of these moves further out, so you'll hear them less and less often."
            : `${back === 1 ? "One idea comes" : `${back} ideas come`} back tomorrow. The rest return in a few days.`}
        </p>
        <div className="mt-6 flex flex-wrap gap-2">
          {quiz.dueCount > quiz.questions.length && (
            <button className="btn btn-main" onClick={() => window.location.reload()}>
              Answer {quiz.dueCount - quiz.questions.length} more
            </button>
          )}
          <Link className="btn btn-plain" href="/library">
            Go to your library
          </Link>
        </div>
      </>
    );
  }
  return (
    <div className="mx-auto max-w-3xl px-5 pt-10">
      <audio ref={audio} />
      {body}
    </div>
  );
}

function Question({
  question,
  place,
  today,
  last,
  say,
  onAnswer,
  onNext,
}: {
  question: QuizView["questions"][number];
  place: string;
  today: Date;
  last: boolean;
  say: (url: string | null) => void;
  onAnswer: (answer: AnswerView) => void;
  onNext: () => void;
}) {
  const [answer, setAnswer] = useState<AnswerView | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const result = useRef<HTMLHeadingElement>(null);
  const answered = !!answer;
  useEffect(() => {
    if (answered) result.current?.focus({ preventScroll: true });
  }, [answered]);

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
  const send = (recording: Blob) =>
    run(async () => {
      const form = new FormData();
      form.set("audio", recording, "answer");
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

  return (
    <>
      <p className="text-soft">{place}</p>
      <h1 className="mt-1 text-3xl leading-snug font-bold sm:text-4xl">{question.question}</h1>
      {question.url && !answer && (
        <button className="link mt-3 min-h-11" onClick={() => say(question.url)}>
          Hear it again
        </button>
      )}
      {!answer ? (
        <div className="mt-8 max-w-md">
          <HoldToTalk label="Hold and answer" busy={busy} busyLabel="Checking your answer" onStart={() => say(null)} onRecorded={(r) => void send(r)} />
          {problem && (
            <div role="alert">
              <p className="font-semibold text-rani">{problem}</p>
              {problem.includes("already answered") && (
                <button className="btn btn-plain mt-3" onClick={onNext}>
                  {last ? "See how you did" : "Next question"}
                </button>
              )}
            </div>
          )}
        </div>
      ) : (
        <div className="mt-8 space-y-5">
          <div className={`rounded-2xl p-5 ${answer.score === 2 ? "bg-haldi" : "bg-paper"}`}>
            <h2 ref={result} tabIndex={-1} className="display text-3xl outline-none">
              {VERDICTS[answer.score]}
            </h2>
            <p className="mt-2 text-lg">{answer.feedback}</p>
          </div>
          <dl className="space-y-4">
            <div>
              <dt className="font-bold">You said</dt>
              <dd>{answer.transcript}</dd>
            </div>
            <div>
              <dt className="font-bold">A full answer covers</dt>
              <dd>
                <ul className="list-disc pl-5">
                  {answer.keyPoints.map((k) => (
                    <li key={k}>{k}</li>
                  ))}
                </ul>
              </dd>
            </div>
          </dl>
          <p className="text-soft">
            Comes back {whenDue(answer.nextDue, today)}.
            {answer.confidence !== null && ` The grader is ${Math.round(answer.confidence * 100)}% sure of this score.`}
          </p>
          <div className="flex flex-wrap gap-2">
            <button className="btn btn-main px-8" disabled={busy} onClick={onNext}>
              {last ? "See how you did" : "Next question"}
            </button>
            {answer.score < 2 && (
              <button className="btn btn-plain" disabled={busy} onClick={() => void override(answer)}>
                I think I was right
              </button>
            )}
          </div>
          {problem && (
            <p role="alert" className="font-semibold text-rani">
              {problem}
            </p>
          )}
        </div>
      )}
    </>
  );
}
