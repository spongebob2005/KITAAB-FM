"use client";
import { useState } from "react";
import { Avatar, AVATAR_NAMES } from "@/components/avatar";
import { api, messageOf, setMe } from "@/lib/client";
import { AVATARS, MAX_NAME, register, type Me } from "@/lib/listener";
import type { LibraryView } from "@/lib/views";

/** The listener's own card: a face and a name on the left, and an attendance register on the right. */
export function LibraryCard({ me, library }: { me: Me | null; library: LibraryView }) {
  const [editing, setEditing] = useState(false);
  const [returned, setReturned] = useState(false);
  const close = () => {
    setReturned(true);
    setEditing(false);
  };
  return (
    <section aria-label="Your library card" className="idcard mt-6">
      <div className="min-w-0">
        {editing ? (
          <Fill me={me} onDone={close} />
        ) : (
          <div className="flex items-center gap-[clamp(1rem,2.5vw,1.75rem)]">
            <Avatar id={me?.avatar} className="size-[clamp(5.5rem,13vw,8.5rem)]" />
            <div className="min-w-0 grow">
              <p className="idcard-name wrap-anywhere">{me?.name ?? "Whose card is this?"}</p>
              <p className="mt-2">{me ? tally(library) : "Pick a face and a name. Friends see them on the tapes you share."}</p>
              {/* The button that had focus is gone after the form closes, so land back here. */}
              <button autoFocus={returned} className={`mt-2 ${me ? "link min-h-11" : "btn btn-plain"}`} onClick={() => setEditing(true)}>
                {me ? "Change face or name" : "Fill in your card"}
              </button>
            </div>
          </div>
        )}
      </div>
      <Register studied={library.studied} />
    </section>
  );
}

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

function tally({ chapters }: LibraryView): string {
  const tapes = chapters.reduce((sum, c) => sum + c.episodes.filter((e) => e.status === "ready").length, 0);
  const questions = chapters.flatMap((c) => c.questions);
  if (tapes === 0) return "No tapes yet. The first one goes on the shelf below.";
  const made = `${count(tapes, "tape", "tapes")} made`;
  if (questions.length === 0) return `${made}.`;
  return `${made}. ${questions.filter((q) => q.box === 4).length} of ${count(questions.length, "question", "questions")} remembered.`;
}

function Fill({ me, onDone }: { me: Me | null; onDone: () => void }) {
  const [avatar, setAvatar] = useState(me?.avatar ?? AVATARS[0]);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  return (
    <form
      onKeyDown={(e) => e.key === "Escape" && !e.nativeEvent.isComposing && onDone()}
      onSubmit={(e) => {
        e.preventDefault();
        const name = String(new FormData(e.currentTarget).get("name"));
        setBusy(true);
        setProblem(null);
        api<Me>("/api/me", { method: "PUT", json: { name, avatar } }).then(
          (saved) => {
            setMe(saved);
            onDone();
          },
          (error) => {
            setProblem(messageOf(error));
            setBusy(false);
          },
        );
      }}
    >
      <fieldset>
        <legend className="font-bold">Pick a face</legend>
        <div className="mt-2 grid max-w-md grid-cols-4 gap-x-2 gap-y-3">
          {AVATARS.map((id) => (
            <label key={id} className="face">
              <input type="radio" name="avatar" className="sr-only" checked={avatar === id} onChange={() => setAvatar(id)} autoFocus={avatar === id} />
              <Avatar id={id} className="w-full max-w-20" />
              <span>{AVATAR_NAMES[id]}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <label className="mt-4 block max-w-md font-bold">
        Your name
        <input
          name="name"
          className="field mt-1 font-normal"
          defaultValue={me?.name}
          required
          maxLength={MAX_NAME}
          autoComplete="given-name"
          aria-describedby="name-note"
          aria-invalid={problem ? true : undefined}
        />
      </label>
      <p id="name-note" className="mt-1 max-w-md">
        A first name is enough. Anyone with a link to one of your tapes can see it.
      </p>
      {problem && (
        <p role="alert" className="mt-2 font-semibold text-rani-deep">
          {problem}
        </p>
      )}
      <div className="mt-3 flex gap-2">
        <button className="btn btn-main" disabled={busy}>
          {busy ? "Saving…" : "Save card"}
        </button>
        <button type="button" className="btn btn-plain" disabled={busy} onClick={onDone}>
          Cancel
        </button>
      </div>
    </form>
  );
}

/** A tick for every day something was made, asked or answered: last week above, this week below. */
function Register({ studied }: { studied: string[] }) {
  const days = register(studied, new Date());
  const came = days.filter((d) => d.came).length;
  return (
    <div className="min-w-0">
      <h2 className="font-bold">Attendance, last week and this week</h2>
      <ol className="register mt-2">
        {days.map((d) => (
          <li key={d.label} data-state={d.state}>
            <span aria-hidden>{d.date}</span>
            {d.came && (
              <svg viewBox="0 0 48 48" aria-hidden className="mark text-rani" fill="none" stroke="currentColor" strokeWidth={6} strokeLinecap="round" strokeLinejoin="round">
                <path d="M7 27 18 39 42 8" pathLength={1} />
              </svg>
            )}
            <span className="sr-only">
              {d.label}
              {d.state === "ahead" ? "" : d.came ? ": here" : ": not here"}
            </span>
          </li>
        ))}
      </ol>
      <p className="mt-2">
        {came === 0 ? "Make a tape, ask a doubt or answer a question to get today’s tick." : "A tick for each day you made a tape, asked a doubt or answered a question."}
      </p>
    </div>
  );
}
