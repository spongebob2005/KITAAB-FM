"use client";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { Avatar } from "@/components/avatar";
import { Cassette } from "@/components/cassette";
import { Counter, Deck, useOnScreen } from "@/components/deck";
import { TalkKey, useHoldToTalk, VoiceMeter } from "@/components/hold-to-talk";
import { Gift } from "@/components/gift";
import { BackIcon, CheckIcon, PauseIcon, PlayIcon, SkipIcon } from "@/components/icons";
import { Reminder } from "@/components/reminder";
import { Share } from "@/components/share";
import { TimeTravel } from "@/components/time-travel";
import { TypeForm } from "@/components/type-form";
import { lengthOf, usePlayer } from "@/components/use-player";
import { api, glideTo, isGliding, messageOf, seenTapes, useApi, useMe } from "@/lib/client";
import { languageOf, styleOf } from "@/lib/config";
import { parseMp3 } from "@/lib/mp3";
import type { DoubtView, EpisodeView, LineView, SavedDoubt } from "@/lib/views";

const isWorking = (e: EpisodeView) => e.status !== "ready" && e.status !== "failed";
const whileWorking = (e: EpisodeView) => (isWorking(e) ? 2500 : null);
const clock = (ms: number) => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, "0")}`;
const NO_LINES: LineView[] = [];
const RATES = [1, 1.25, 1.5, 2, 0.8];
/** Long lines are set smaller, so the display keeps its size from one line to the next. */
const lineSize = (text: string) =>
  text.length > 150 ? "text-lg md:text-xl" : text.length > 90 ? "text-xl md:text-2xl" : "text-xl md:text-[clamp(1.5rem,2.5vw,2.1rem)]";
/** Room for the display's usual contents, so the keys stay put as they change. */
const displaySize = "min-h-44 md:min-h-60 lg:min-h-72";
const speakerFill = { A: "data-on:bg-rani", B: "data-on:bg-indigo" };

/** Segments are written in parallel. Only play up to the first gap, so nothing is skipped. */
function withoutGaps(episode: EpisodeView | undefined): LineView[] {
  if (!episode) return NO_LINES;
  const present = new Set(episode.lines.map((l) => l.idea));
  const gap = episode.ideas.findIndex((_, i) => !present.has(i));
  return gap < 0 ? episode.lines : episode.lines.filter((l) => l.idea < gap);
}

/** `part` opens the tape at one of its ideas. `guest` is someone listening through a shared link: they can play and read along, and nothing else. */
export function Player({ id, guest = false, part }: { id: string; guest?: boolean; part?: number }) {
  const { data: episode, error, reload } = useApi<EpisodeView>(`/api/${guest ? "listen" : "episodes"}/${id}`, whileWorking);
  if (!episode) {
    const tape = seenTapes.get(id);
    return (
      <Deck
        color={tape?.language ? languageOf(tape.language).color : undefined}
        tape={
          <Cassette
            name={`tape-${id}`}
            title={tape?.title ?? ""}
            language={tape?.language}
            minutes={tape?.minutes}
            motion={error ? undefined : "play"}
          />
        }
        keys={
          <>
            <span className="key" aria-hidden />
            <span className="key key-main grow-[2.1]" aria-hidden />
            <span className="key" aria-hidden />
            <span className="key max-md:hidden" aria-hidden />
            <span className="key grow-[1.7]" aria-hidden />
          </>
        }
      >
        <div className={displaySize}>
          <h1 className="display text-3xl leading-tight">{error ? "This tape won't play" : "Loading your tape"}</h1>
          {error && (
            <p className="mt-3">
              {error}{" "}
              <Link className="link" href={guest ? "/" : "/library"}>
                {guest ? "Make a tape of your own" : "Go to your library"}
              </Link>
            </p>
          )}
        </div>
        <div className="mt-auto pt-10" aria-hidden>
          <div className="flex">
            <Counter value={0} />
          </div>
          <input type="range" className="seek mt-2" style={{ "--at": "0%" } as React.CSSProperties} defaultValue={0} disabled tabIndex={-1} />
        </div>
      </Deck>
    );
  }
  return <Episode episode={episode} reload={reload} guest={guest} part={part} />;
}

function Episode({ episode, reload, guest, part }: { episode: EpisodeView; reload: () => void; guest: boolean; part?: number }) {
  const working = isWorking(episode);
  const lines = useMemo(() => withoutGaps(episode), [episode]);
  const partStart = part === undefined ? -1 : lines.findIndex((l) => l.idea === part);
  const player = usePlayer(episode.id, lines, working, reload, partStart < 0 ? undefined : partStart);
  const { hosts } = styleOf(episode.style);
  const { line } = player;
  const me = useMe();
  const from = episode.gift?.from;
  const deck = useRef<HTMLDivElement>(null);
  const deckSeen = useOnScreen(deck);
  const idea = line?.idea ?? lines.at(-1)?.idea ?? 0;

  // How long each idea runs, estimated for ideas that aren't written yet.
  const tracks = useMemo(() => {
    const guess = (episode.minutes * 60_000) / Math.max(episode.ideas.length, 1);
    return episode.ideas.map((i, n) => {
      const own = lines.filter((l) => l.idea === n);
      return { title: i.title, ms: own.length ? own.reduce((sum, l) => sum + lengthOf(l), 0) : guess, ready: own.length > 0 };
    });
  }, [episode, lines]);
  const total = tracks.reduce((sum, s) => sum + s.ms, 0) || 1;
  const canPlay = !!lines[0]?.url;
  const at = Math.min(player.positionMs / total, 1);
  const startOf = (track: number) => tracks.slice(0, track).reduce((sum, t) => sum + t.ms, 0);

  const { pause, goTo, index } = player;
  const answerAudio = useRef<HTMLAudioElement>(null);
  const say = (url: string | null) => {
    if (!answerAudio.current) return;
    answerAudio.current.pause();
    if (!url) return;
    answerAudio.current.src = url;
    answerAudio.current.play().catch(() => {}); // the words are on screen as well
  };
  const { data: asked, reload: reloadAsked } = useApi<SavedDoubt[]>(guest ? null : `/api/episodes/${episode.id}/doubts`);
  const doubt = useDoubt(episode.id, line?.id, say, reloadAsked);
  const closeDoubt = () => {
    doubt.close();
    setTyping(false);
  };
  const [typing, setTyping] = useState(false);
  const talk = useHoldToTalk({
    onStart: () => {
      closeDoubt();
      pause();
      if (deck.current) glideTo(deck.current, "start");
    },
    onRecorded: (recording) => void doubt.ask(recording),
  });
  const asking = talk.phase !== "idle" || doubt.busy;
  const play = () => {
    closeDoubt();
    player.play();
  };
  const step = (to: number) => {
    closeDoubt();
    goTo(to);
  };
  useEffect(() => {
    if (!("mediaSession" in navigator) || !canPlay) return;
    navigator.mediaSession.metadata = new MediaMetadata({ title: episode.title ?? episode.chapter.title, artist: "Kitaab FM" });
  }, [canPlay, episode.title, episode.chapter.title]);
  useEffect(() => {
    if (!("mediaSession" in navigator)) return;
    const actions = {
      play,
      pause,
      previoustrack: () => goTo(Math.max(index - 1, 0)),
      nexttrack: () => goTo(Math.min(index + 1, Math.max(lines.length - 1, 0))),
    };
    for (const [name, run] of Object.entries(actions)) navigator.mediaSession.setActionHandler(name as MediaSessionAction, run);
  });
  // The keys a video player has, unless the pressed key already means something where the focus is.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!canPlay || asking || e.defaultPrevented || e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
      const on = e.target as HTMLElement;
      if (on.closest("input, textarea, select, [role=region]")) return;
      if (e.key === " " && !on.closest("a, button")) (player.playing ? pause : play)();
      else if (e.key === "ArrowLeft" && index > 0) step(index - 1);
      else if (e.key === "ArrowRight" && index < lines.length - 1) step(index + 1);
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const title = episode.title ?? episode.chapter.title;
  const before = lines[index - 1];
  const after = lines.slice(index + 1, index + 3);
  const host = hosts.A.name;
  const status =
    player.problem ??
    talk.problem ??
    (asking || typing || doubt.answer || doubt.problem || !line ? (
      ""
    ) : player.waiting ? (
      "Recording the next line…"
    ) : working ? (
      <Progress episode={episode} />
    ) : partStart >= 0 && idea === part && !player.ended ? (
      <>
        This is the part to hear again.{" "}
        <Link className="link" href={`/quiz/${episode.chapter.id}`}>
          Back to the quiz
        </Link>
      </>
    ) : player.resumed ? (
      "This is where you left off."
    ) : player.ended ? (
      ""
    ) : guest ? (
      from && (
        <span className="flex items-center gap-2">
          <Avatar id={from.avatar} className="-my-1 size-7" />
          <span className="min-w-0 pt-0.5 wrap-anywhere">{from.name} shared this tape</span>
        </span>
      )
    ) : (
      "Lost? Press Ask."
    ));
  const nextRate = RATES[(RATES.indexOf(player.rate) + 1) % RATES.length];
  const speed = { onClick: () => player.setRate(nextRate), "aria-label": `Speed ${player.rate}x. Change to ${nextRate}x`, title: "Change the speed" };

  let display: React.ReactNode;
  if (episode.status === "failed" && !canPlay) display = <Failed episode={episode} reload={reload} />;
  else if (asking)
    display = (
      <>
        <p className="font-bold text-rani">{doubt.busy ? `${host} is thinking…` : `${host} is listening`}</p>
        <p className="mt-1 text-xl leading-normal font-semibold md:text-2xl">
          {doubt.busy ? "Looking through your chapter for the answer." : "Ask about the part you just heard, in any language."}
        </p>
        {!doubt.busy && <VoiceMeter stream={talk.stream} />}
      </>
    );
  else if (typing)
    display = (
      <TypeForm
        label={`Ask ${host} about the part you just heard`}
        onSend={(text) => {
          setTyping(false);
          void doubt.ask(text);
        }}
        onCancel={() => setTyping(false)}
      />
    );
  else if (doubt.answer || doubt.problem)
    display = (
      <div className="arrive wrap-anywhere">
        {doubt.answer ? (
          <>
            <p className="flex gap-2 text-soft">
              {me && <Avatar id={me.avatar} className="-mt-0.5 size-7" />}
              <span className="min-w-0">You asked: {doubt.answer.question}</span>
            </p>
            <p className="mt-2 font-bold text-rani">{host}</p>
            <p className={`mt-1 leading-normal font-semibold ${doubt.answer.answer.length > 150 ? "text-lg" : "text-xl"}`}>{doubt.answer.answer}</p>
            {!doubt.answer.inChapter && <p className="mt-2 text-soft">Your chapter doesn&apos;t cover this directly.</p>}
          </>
        ) : (
          <p role="alert" className="text-lg font-semibold text-rani">
            {doubt.problem}
          </p>
        )}
        <button className="btn btn-plain mt-3" onClick={play}>
          Back to the episode
        </button>
      </div>
    );
  else if (!canPlay)
    display = (
      <>
        <p className="flex items-center gap-2 font-bold">
          <span className="mb-1 size-3 rounded-full bg-record" aria-hidden />
          Recording your tape
        </p>
        <p role="status" className="sr-only">
          <Progress episode={episode} />
        </p>
        <Steps episode={episode} />
        <p className="mt-3 text-soft">You can start listening as soon as the first lines are recorded.</p>
      </>
    );
  else if (player.ended && guest)
    display = (
      <div className="arrive">
        <p className="font-bold text-rani">End of the tape</p>
        <p className="mt-1 text-xl leading-normal font-semibold md:text-2xl">What would yours be about?</p>
        <p className="mt-2 text-soft">Add a chapter, pick a language, and two hosts talk it through. You can stop them to ask a doubt.</p>
        <Link className="btn btn-main mt-3" href="/">
          Make your own tape
        </Link>
      </div>
    );
  else if (player.ended)
    display = (
      <div className="arrive">
        <p className="font-bold text-rani">End of the tape</p>
        <p className="mt-1 text-xl leading-normal font-semibold md:text-2xl">
          Say the {tracks.length === 1 ? "idea" : `${tracks.length} ideas`} back to yourself. What do you remember?
        </p>
        <p className="mt-2 text-soft">Your quiz opens the day after the tape is made, once you&apos;ve had time to forget a little.</p>
        <Link className="btn btn-plain mt-3" href={`/quiz/${episode.chapter.id}`}>
          Check your quiz
        </Link>
      </div>
    );
  else if (!line)
    display = (
      <>
        <p className="font-bold text-rani">You&apos;ve caught up</p>
        <p className="mt-1 text-xl leading-normal font-semibold md:text-2xl">
          The hosts are still recording the next part. It plays by itself when it&apos;s ready.
        </p>
      </>
    );
  else
    display = (
      <div>
        <p className="flex gap-2">
          {(["A", "B"] as const).map((s) => (
            <span key={s} className={`voice ${speakerFill[s]}`} data-on={line.speaker === s || undefined}>
              <span className="voice-bars" data-moving={player.playing || undefined} aria-hidden>
                <i />
                <i />
                <i />
              </span>
              {hosts[s].name}
              {line.speaker === s && <span className="sr-only"> is speaking</span>}
            </span>
          ))}
        </p>
        <div lang={languageOf(episode.language).code} className="mt-3 wrap-anywhere">
          {before && <p className="mb-2 line-clamp-1 text-soft max-lg:hidden">{before.text}</p>}
          <p className={`line-clamp-6 leading-normal font-semibold ${lineSize(line.text)}`}>{line.text}</p>
          {after.map((l, i) => (
            <p key={l.id} className={`mt-2.5 text-soft ${i === 0 ? "line-clamp-2 max-md:hidden" : "line-clamp-1 max-lg:hidden"}`}>
              {l.text}
            </p>
          ))}
        </div>
      </div>
    );

  return (
    <>
      <audio {...player.audioProps} />
      <audio ref={answerAudio} />
      <Deck
        ref={deck}
        color={languageOf(episode.language).color}
        tape={
          <Cassette
            name={`tape-${episode.id}`}
            title={episode.chapter.title}
            language={episode.language}
            minutes={episode.minutes}
            progress={at}
            motion={player.playing || (working && !canPlay) ? "play" : undefined}
          />
        }
        keys={
          <>
            <button
              className="key"
              disabled={!canPlay || asking || index === 0}
              onClick={() => step(index - 1)}
              aria-label="Back one line"
              title="Back one line (left arrow)"
            >
              <BackIcon className="size-6" />
            </button>
            <button
              className="key key-main grow-[2.1]"
              disabled={!canPlay || asking}
              data-down={player.playing || undefined}
              title={player.playing ? "Pause (space bar)" : "Play (space bar)"}
              onClick={player.playing ? pause : play}
            >
              {player.playing ? <PauseIcon className="size-6" /> : <PlayIcon className="size-6" />}
              <span className="pt-1">{player.playing ? "Pause" : player.ended ? "Replay" : "Play"}</span>
            </button>
            <button
              className="key"
              disabled={!canPlay || asking || index >= lines.length - 1}
              onClick={() => step(index + 1)}
              aria-label="Skip one line"
              title="Skip one line (right arrow)"
            >
              <SkipIcon className="size-6" />
            </button>
            <button className="key max-md:hidden" {...speed}>
              <span className="pt-1 tabular-nums">{player.rate}x</span>
            </button>
            {guest ? (
              <Link className="key grow-[1.7]" href="/">
                <span className="pt-1">
                  Make yours<span className="sr-only">: a tape from your own chapter</span>
                </span>
              </Link>
            ) : (
              <TalkKey talk={talk} busy={doubt.busy} busyLabel={`${host} is thinking…`} disabled={!canPlay} narrow>
                Ask<span className="max-md:sr-only"> a doubt</span>
              </TalkKey>
            )}
          </>
        }
      >
        <div className={displaySize} aria-live={asking || doubt.answer ? "polite" : "off"}>
          {display}
        </div>
        <div className="mt-auto pt-3">
          <div className="flex min-h-6 flex-wrap items-baseline gap-x-3 text-sm font-semibold">
            <p role="status">{status}</p>
            {canPlay && !guest && !asking && !typing && !doubt.answer && !player.ended && (
              <button
                className="link min-h-6"
                onClick={() => {
                  pause();
                  doubt.close();
                  talk.clearProblem();
                  setTyping(true);
                }}
              >
                Type a doubt
              </button>
            )}
          </div>
          <div className="mt-1 flex items-center gap-3">
            <Counter value={(player.positionMs / 1000) * 2.3} />
            {tracks.length > 0 && (
              <span className="pt-1 tabular-nums">
                {clock(player.positionMs)} of {working ? "about " : ""}
                {clock(total)}
              </span>
            )}
            <button className="btn ml-auto px-3 tabular-nums underline underline-offset-4 md:hidden" {...speed}>
              {player.rate}x
            </button>
          </div>
          <div className="relative mt-2">
            <input
              type="range"
              className="seek"
              style={{ "--at": `${at * 100}%` } as React.CSSProperties}
              aria-label="Position in the episode"
              aria-valuetext={`${clock(player.positionMs)} of ${clock(total)}`}
              min={0}
              max={Math.round(total)}
              step={1000}
              value={Math.min(player.positionMs, total)}
              onChange={(e) => player.jump(Number(e.target.value))}
              disabled={!canPlay || asking}
            />
            {tracks.slice(1).map((_, i) => (
              <span
                key={i}
                aria-hidden
                className="pointer-events-none absolute top-1/2 h-3.5 w-0.5 -translate-y-1/2 bg-ink"
                style={{ left: `${(startOf(i + 1) / total) * 100}%` }}
              />
            ))}
          </div>
        </div>
      </Deck>

      <div className="grow bg-paper pt-[clamp(1.8rem,4vw,3.2rem)] pb-14 text-ink [--ring:var(--color-ink)] max-md:pb-32">
        <div className="page">
          <div className="flex flex-wrap items-end justify-between gap-x-10">
            <div className="min-w-0 max-w-3xl">
              {/* Loose enough for the marks above and below Indian scripts. */}
              <h1 className="display text-[clamp(1.6rem,3.4vw,2.6rem)] leading-[1.35] wrap-anywhere">{title}</h1>
              <p className="mt-1 text-soft wrap-anywhere">
                {episode.title && <>From {episode.chapter.title}. </>}
                {styleOf(episode.style).name} in {languageOf(episode.language).name}, with{" "}
                <span className="font-semibold text-rani">{hosts.A.name}</span> and <span className="font-semibold text-indigo">{hosts.B.name}</span>.
              </p>
            </div>
            {episode.gift && !episode.gift.mine && <Gift tapeId={episode.id} gift={episode.gift} />}
            {episode.status === "ready" && !guest && <Share episodeId={episode.id} title={title} initial={episode.shareId} />}
          </div>
          {episode.status === "failed" && canPlay && (
            <div className="mt-8">
              <Failed episode={episode} reload={reload} />
            </div>
          )}
        </div>
        <div className="page mt-9 grid gap-x-[clamp(2rem,6vw,5.5rem)] gap-y-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.7fr)] lg:grid-rows-[auto_1fr]">
          {tracks.length > 0 && (
            <section className="min-w-0">
              <h2 className="display text-2xl leading-normal">Side A</h2>
              <ol className="mt-1 font-hand text-xl leading-normal font-bold text-pen" aria-label="Key ideas">
                {tracks.map((t, i) => {
                  const now = idea === i && canPlay && (player.playing || player.positionMs > 0) && !player.ended;
                  return (
                    <li key={i} className="border-b-[1.5px] border-rule">
                      <button
                        className="flex min-h-12 w-full items-baseline justify-between gap-4 pt-2.5 pb-1 text-left hover:underline disabled:opacity-60 disabled:hover:no-underline"
                        disabled={!t.ready || asking}
                        aria-current={now ? "true" : undefined}
                        onClick={() => {
                          goTo(lines.findIndex((l) => l.idea === i));
                          play();
                        }}
                      >
                        <span className="min-w-0 wrap-anywhere">{t.title}</span>
                        <span className={`shrink-0 tabular-nums ${now ? "text-rani" : ""}`}>
                          {!t.ready ? "soon" : now ? (player.playing ? "playing" : "paused") : clock(startOf(i))}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ol>
              {!!asked?.length && (
                <Doubts
                  doubts={asked}
                  host={host}
                  disabled={asking}
                  onHear={(url) => {
                    pause();
                    say(url);
                  }}
                />
              )}
            </section>
          )}
          <div className="min-w-0 lg:col-start-2 lg:row-span-2 lg:row-start-1">
            <Transcript
              episode={episode}
              lines={lines}
              index={canPlay ? index : -1}
              following={player.playing && !deckSeen}
              onPick={(i) => (goTo(i), play())}
            />
          </div>
          <div className="min-w-0 space-y-10 lg:col-start-1">
            {episode.status === "ready" && <Remember episode={episode} lines={lines} guest={guest} />}
            {!!episode.ideas[idea]?.sources.length && (
              <section className="max-lg:hidden">
                <h2 className="display text-xl leading-normal">In the chapter</h2>
                <p className="text-soft">What this part of the tape is based on.</p>
                <div
                  className="mt-3 max-h-80 overflow-y-auto overscroll-contain border-l-4 border-haldi pl-4 text-base whitespace-pre-line"
                  tabIndex={0}
                  role="region"
                  aria-label="Source text"
                >
                  {episode.ideas[idea].sources.join("\n\n").replace(/^## /gm, "")}
                </div>
              </section>
            )}
          </div>
        </div>
      </div>
    </>
  );
}

const STEPS = ["Find the key ideas", "Write the conversation", "Record the hosts"];

/** What's done, what's happening and what's left, while there is nothing to listen to yet. */
function Steps({ episode }: { episode: EpisodeView }) {
  const now = episode.status === "outlining" ? 0 : episode.lines.length === 0 ? 1 : 2;
  return (
    <ol className="mt-2 space-y-1 text-xl leading-normal md:text-2xl">
      {STEPS.map((step, i) => (
        <li key={step} aria-current={i === now ? "step" : undefined} className={`flex items-center gap-2.5 ${i === now ? "font-semibold" : "text-soft"}`}>
          <span aria-hidden className="mb-1 grid size-5 shrink-0 place-items-center">
            {i < now ? <CheckIcon className="size-5" /> : <span className={`size-2.5 rounded-full ${i === now ? "bg-ink" : "ring-[1.5px] ring-soft ring-inset"}`} />}
          </span>
          {step}
          <span className="sr-only">{i < now ? " (done)" : ""}</span>
        </li>
      ))}
    </ol>
  );
}

function Progress({ episode }: { episode: EpisodeView }) {
  const voiced = episode.lines.filter((l) => l.url).length;
  const step =
    episode.status === "outlining"
      ? "Finding the key ideas"
      : episode.lines.length === 0
        ? "Writing the conversation"
        : `Recording the hosts, ${voiced} of ${episode.status === "scripting" ? "about " : ""}${episode.lines.length} lines`;
  return <>{step}…</>;
}

function Failed({ episode, reload }: { episode: EpisodeView; reload: () => void }) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  return (
    <div role="alert">
      <h2 className="display text-xl leading-normal">The recording stopped partway</h2>
      <p className="mt-1">{problem ?? episode.error} Finished parts are saved.</p>
      <button
        className="btn btn-main mt-3"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setProblem(null);
          try {
            await api(`/api/episodes/${episode.id}/retry`, { method: "POST" });
            reload();
          } catch (e) {
            setProblem(messageOf(e));
            setBusy(false);
          }
        }}
      >
        {busy ? "Continuing…" : "Continue making it"}
      </button>
    </div>
  );
}

function Transcript({
  episode,
  lines,
  index,
  following,
  onPick,
}: {
  episode: EpisodeView;
  lines: LineView[];
  index: number;
  following: boolean;
  onPick: (index: number) => void;
}) {
  const { hosts } = styleOf(episode.style);
  const current = useRef<HTMLLIElement>(null);
  const last = useRef<{ el: HTMLElement; index: number } | null>(null);
  useEffect(() => {
    const el = current.current;
    const before = last.current;
    last.current = following && el ? { el, index } : null;
    if (!following || !el) return;
    // Only for someone reading along: whoever scrolled away is left alone until the spoken line is back in view.
    const { top, bottom } = (before && index === before.index + 1 ? before.el : el).getBoundingClientRect();
    if (bottom < 0 || top > window.innerHeight || isGliding()) return;
    glideTo(el, "center");
  }, [index, following]);
  if (lines.length === 0) {
    return <p className="text-soft">The conversation appears here as it&apos;s written.</p>;
  }
  return (
    <section aria-label="Transcript" lang={languageOf(episode.language).code}>
      <ol className="max-w-[72ch]">
        {lines.map((l, i) => {
          const opens = i === 0 || lines[i - 1].idea !== l.idea;
          return (
            <li key={l.id} ref={i === index ? current : undefined}>
              {opens && <h2 className={`display text-xl leading-snug wrap-anywhere ${i > 0 ? "mt-8" : ""} mb-2`}>{episode.ideas[l.idea]?.title}</h2>}
              <button
                className={`-mx-3 block w-[calc(100%+1.5rem)] rounded-xl px-3 pt-2.5 pb-1.5 text-left sm:grid sm:grid-cols-[4.5rem_minmax(0,1fr)] sm:items-baseline sm:gap-x-3 ${i === index ? "bg-haldi" : "hover:bg-ink/6"}`}
                aria-current={i === index ? "true" : undefined}
                onClick={() => onPick(i)}
              >
                <span className={`block text-sm font-bold ${l.speaker === "B" ? "text-indigo" : i === index ? "text-rani-deep" : "text-rani"}`}>
                  {hosts[l.speaker].name}
                </span>
                <span className="text-lg leading-relaxed wrap-anywhere">{l.text}</span>
              </button>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

/** A question asked while the tape is paused, aloud or in writing, and the host's answer. */
function useDoubt(episodeId: string, lineId: string | undefined, say: (url: string | null) => void, onAnswered: () => void) {
  const [answer, setAnswer] = useState<DoubtView | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  async function ask(said: Blob | string) {
    setBusy(true);
    const form = new FormData();
    if (typeof said === "string") form.set("text", said);
    else form.set("audio", said, "doubt");
    form.set("episodeId", episodeId);
    if (lineId) form.set("lineId", lineId);
    try {
      const given = await api<DoubtView>("/api/doubt", { method: "POST", form });
      setAnswer(given);
      say(given.url);
      onAnswered();
    } catch (e) {
      setProblem(messageOf(e));
    } finally {
      setBusy(false);
    }
  }
  const close = () => {
    say(null);
    setAnswer(null);
    setProblem(null);
  };
  return { answer, busy, problem, ask, close };
}

/** What was asked before, kept with the tape so an answer can be read or heard again. */
function Doubts({ doubts, host, disabled, onHear }: { doubts: SavedDoubt[]; host: string; disabled: boolean; onHear: (url: string) => void }) {
  const me = useMe();
  return (
    <div className="mt-10">
      <h2 className="display flex items-center gap-2.5 text-xl leading-normal">
        {me && <Avatar id={me.avatar} className="mb-1 size-8" />}
        Your doubts
      </h2>
      <ul className="mt-1">
        {doubts.map((d) => (
          <li key={d.id} className="border-b-[1.5px] border-rule">
            <details>
              <summary className="min-h-11 cursor-pointer py-2.5 font-semibold wrap-anywhere">{d.question}</summary>
              <p className="pb-2 wrap-anywhere">{d.answer}</p>
              {d.url && (
                <button className="link mb-1 min-h-11" disabled={disabled} onClick={() => onHear(d.url!)}>
                  Hear {host}&apos;s answer
                </button>
              )}
            </details>
          </li>
        ))}
      </ul>
    </div>
  );
}

const PREPARING = "Preparing the file…";

function Remember({ episode, lines, guest }: { episode: EpisodeView; lines: LineView[]; guest: boolean }) {
  const [saving, setSaving] = useState<string | null>(null);

  async function download() {
    setSaving(PREPARING);
    try {
      const clips: BlobPart[] = [];
      for (const l of lines) {
        const response = await fetch(l.url!);
        if (!response.ok) throw new Error();
        clips.push(parseMp3(new Uint8Array(await response.arrayBuffer())).audio as BlobPart);
      }
      const link = document.createElement("a");
      link.href = URL.createObjectURL(new Blob(clips, { type: "audio/mpeg" }));
      link.download = `${(episode.title ?? "Kitaab FM").replace(/[\\/:*?"<>|]/g, "")}.mp3`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
      setSaving(null);
    } catch {
      setSaving("The download failed. Reload the page and try again.");
    }
  }

  return (
    <section className="rounded-2xl bg-ink p-5 text-paper [--ring:var(--color-haldi)]">
      <h2 className="display text-xl leading-normal">Worth remembering</h2>
      <ol className="mt-2 list-disc space-y-1 pl-5 wrap-anywhere" lang={languageOf(episode.language).code}>
        {episode.recap.map((r) => (
          <li key={r}>{r}</li>
        ))}
      </ol>
      <p className="mt-4">
        {guest
          ? "On a tape of your own, a short voice quiz the next day checks what stayed with you."
          : "Tomorrow you rewind: a few spoken questions on this tape. The parts you forget come back until they stick."}
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        {guest ? (
          <Link className="btn btn-plain" href="/">
            Make your own tape
          </Link>
        ) : (
          <>
            <Link className="btn btn-plain" href={`/quiz/${episode.chapter.id}`}>
              Open the quiz
            </Link>
            <button className="btn btn-plain" disabled={saving === PREPARING} onClick={() => void download()}>
              {saving === PREPARING ? saving : "Download MP3"}
            </button>
          </>
        )}
      </div>
      {saving && saving !== PREPARING && (
        <p role="alert" className="mt-2 font-semibold text-haldi">
          {saving}
        </p>
      )}
      {!guest && (
        <div className="mt-3 space-y-3">
          <Reminder chapterId={episode.chapter.id} />
          <TimeTravel days={[1]} />
        </div>
      )}
    </section>
  );
}
