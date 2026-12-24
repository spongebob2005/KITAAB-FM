"use client";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { HoldToTalk } from "@/components/hold-to-talk";
import { TimeTravel } from "@/components/time-travel";
import { DialFace } from "@/components/tuning-dial";
import { lengthOf, usePlayer } from "@/components/use-player";
import { api, messageOf, useApi } from "@/lib/client";
import { languageOf, styleOf } from "@/lib/config";
import { parseMp3 } from "@/lib/mp3";
import type { DoubtView, EpisodeView, LineView } from "@/lib/views";

const isWorking = (e: EpisodeView) => e.status !== "ready" && e.status !== "failed";
const whileWorking = (e: EpisodeView) => (isWorking(e) ? 2500 : null);
const clock = (ms: number) => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, "0")}`;
const NO_LINES: LineView[] = [];

/** Segments are written in parallel. Only play up to the first gap, so nothing is skipped. */
function withoutGaps(episode: EpisodeView | undefined): LineView[] {
  if (!episode) return NO_LINES;
  const present = new Set(episode.lines.map((l) => l.idea));
  const gap = episode.ideas.findIndex((_, i) => !present.has(i));
  return gap < 0 ? episode.lines : episode.lines.filter((l) => l.idea < gap);
}

export function Player({ id }: { id: string }) {
  const { data: episode, error, reload } = useApi<EpisodeView>(`/api/episodes/${id}`, whileWorking);
  if (!episode) {
    return (
      <div className="mx-auto max-w-6xl px-5 pt-10">
        <h1 className="display text-3xl">{error ? "This episode won't open" : "Tuning in"}</h1>
        {error && <p className="mt-3">{error}</p>}
      </div>
    );
  }
  return <Episode episode={episode} reload={reload} />;
}

function Episode({ episode, reload }: { episode: EpisodeView; reload: () => void }) {
  const working = isWorking(episode);
  const lines = useMemo(() => withoutGaps(episode), [episode]);
  const player = usePlayer(lines, working);
  const { hosts } = styleOf(episode.style);
  const { line } = player;
  const idea = line?.idea ?? 0;

  // How long each idea runs, estimated for ideas that aren't written yet.
  const stations = useMemo(() => {
    const guess = (episode.minutes * 60_000) / Math.max(episode.ideas.length, 1);
    return episode.ideas.map((i, n) => {
      const own = lines.filter((l) => l.idea === n);
      return { title: i.title, ms: own.length ? own.reduce((sum, l) => sum + lengthOf(l), 0) : guess, ready: own.length > 0 };
    });
  }, [episode, lines]);
  const total = stations.reduce((sum, s) => sum + s.ms, 0) || 1;
  const canPlay = !!lines[0]?.url;

  const { play, pause, goTo, index } = player;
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

  return (
    <>
      <audio {...player.audioProps} />
      <div className="mx-auto max-w-6xl px-5 pt-4 pb-7">
        <h1 className="display text-[clamp(2rem,5vw,3.75rem)] leading-[1.12]">{episode.title ?? episode.chapter.title}</h1>
        <p className="mt-2 text-soft">
          {episode.title && <>From {episode.chapter.title}. </>}
          {styleOf(episode.style).name} in {languageOf(episode.language).name}, with{" "}
          <span className="font-semibold text-rani">{hosts.A.name}</span> and <span className="font-semibold text-indigo">{hosts.B.name}</span>.
        </p>
      </div>

      <div className="sticky top-[-6.6rem] z-20 lg:top-0">
      {stations.length > 0 && (
        <DialFace position={Math.min(player.positionMs / total, 1)} smooth="play">
          <ol className="flex pt-3 pb-2" aria-label="Key ideas">
            {stations.map((s, i) => (
              <li key={i} style={{ width: `${(s.ms / total) * 100}%` }} className="min-w-0 border-l-2 border-ink">
                <button
                  className="flex min-h-14 w-full items-end px-2 text-left leading-tight font-semibold hover:underline disabled:opacity-50 aria-current:font-extrabold"
                  disabled={!s.ready}
                  aria-current={idea === i && canPlay ? "true" : undefined}
                  onClick={() => {
                    goTo(lines.findIndex((l) => l.idea === i));
                    play();
                  }}
                >
                  <span className="line-clamp-2">{s.title}</span>
                </button>
              </li>
            ))}
          </ol>
          <input
            type="range"
            aria-label="Position in the episode"
            aria-valuetext={`${clock(player.positionMs)} of ${clock(total)}`}
            min={0}
            max={Math.round(total)}
            step={1000}
            value={Math.min(player.positionMs, total)}
            onChange={(e) => player.jump(Number(e.target.value))}
            disabled={!canPlay}
            className="absolute inset-x-0 bottom-0 z-10 h-8 w-full cursor-pointer opacity-0 focus-visible:opacity-60"
          />
        </DialFace>
      )}

      <div className="border-b border-line bg-wall">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-3 gap-y-2 px-5 py-3">
          <button className="btn btn-main min-h-12 w-24 px-3 text-lg sm:w-32" disabled={!canPlay} onClick={player.playing ? pause : play}>
            {player.playing ? "Pause" : "Play"}
          </button>
          <button className="btn btn-plain px-3" disabled={!canPlay || index === 0} onClick={() => goTo(index - 1)} aria-label="Back one line">
            Back
          </button>
          <button className="btn btn-plain px-3" disabled={!canPlay || index >= lines.length - 1} onClick={() => goTo(index + 1)} aria-label="Skip one line">
            Skip
          </button>
          <label>
            <span className="sr-only">Speed</span>
            <select className="field w-auto" value={player.rate} onChange={(e) => player.setRate(Number(e.target.value))}>
              {[0.8, 1, 1.25, 1.5, 2].map((r) => (
                <option key={r} value={r}>
                  {r}x
                </option>
              ))}
            </select>
          </label>
          <span className="text-soft tabular-nums">
            {clock(player.positionMs)} / {working ? "about " : ""}
            {clock(total)}
          </span>
          <p role="status" className="basis-full font-medium sm:ml-auto sm:basis-auto">
            {player.problem ?? (player.waiting ? "Recording the next line" : working ? <Progress episode={episode} canPlay={canPlay} /> : "")}
          </p>
        </div>
      </div>
      </div>

      {episode.status === "failed" && <Failed episode={episode} reload={reload} />}

      <div className="mx-auto grid max-w-6xl gap-x-14 gap-y-10 px-5 pt-8 lg:grid-cols-[1.5fr_1fr]">
        <Transcript episode={episode} lines={lines} index={canPlay ? index : -1} following={player.playing} onPick={(i) => (goTo(i), play())} />
        <aside className="space-y-10 max-lg:contents">
          {canPlay && <Doubt episodeId={episode.id} lineId={line?.id} host={hosts.A.name} onStart={pause} onResume={play} />}
          {episode.ideas[idea] && (
            <section className="max-lg:hidden">
              <h2 className="text-xl font-bold">In the chapter</h2>
              <p className="mt-1 text-soft">What this part of the episode is based on.</p>
              <div className="mt-3 max-h-80 overflow-y-auto border-l-4 border-haldi pl-4 text-base whitespace-pre-line" tabIndex={0} role="region" aria-label="Source text">
                {episode.ideas[idea].sources.join("\n\n").replace(/^## /gm, "")}
              </div>
            </section>
          )}
          {episode.status === "ready" && <Remember episode={episode} lines={lines} />}
        </aside>
      </div>
    </>
  );
}

function Progress({ episode, canPlay }: { episode: EpisodeView; canPlay: boolean }) {
  const voiced = episode.lines.filter((l) => l.url).length;
  const step =
    episode.status === "outlining"
      ? "Finding the key ideas"
      : episode.lines.length === 0
        ? "Writing the conversation"
        : `Recording the hosts, ${voiced} of ${episode.status === "scripting" ? "about " : ""}${episode.lines.length} lines`;
  return <>{canPlay ? `${step}. You can start listening.` : `${step}. This takes a minute or two.`}</>;
}

function Failed({ episode, reload }: { episode: EpisodeView; reload: () => void }) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  return (
    <div role="alert" className="mx-auto max-w-6xl px-5 pt-8">
      <h2 className="text-xl font-bold">The episode stopped partway</h2>
      <p className="mt-1">{problem ?? episode.error} Finished parts are saved.</p>
      <button
        className="btn btn-main mt-3"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          try {
            await api(`/api/episodes/${episode.id}/retry`, { method: "POST" });
            reload();
          } catch (e) {
            setProblem(messageOf(e));
            setBusy(false);
          }
        }}
      >
        Continue making it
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
  useEffect(() => {
    if (following) current.current?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [index, following]);
  if (lines.length === 0) {
    return <p className="text-soft">The conversation appears here as it&apos;s written.</p>;
  }
  return (
    <section aria-label="Transcript" lang={languageOf(episode.language).code}>
      <ol className="max-w-[62ch]">
        {lines.map((l, i) => {
          const opens = i === 0 || lines[i - 1].idea !== l.idea;
          return (
            <li key={l.id} ref={i === index ? current : undefined} className="scroll-mt-52">
              {opens && <h2 className={`text-xl font-bold ${i > 0 ? "mt-8" : ""} mb-2`}>{episode.ideas[l.idea]?.title}</h2>}
              <button
                className={`-mx-3 block w-full rounded-lg px-3 py-2 text-left hover:bg-paper/70 ${i === index ? "bg-paper" : ""}`}
                aria-current={i === index ? "true" : undefined}
                onClick={() => onPick(i)}
              >
                <span className={`block text-sm font-bold ${l.speaker === "A" ? "text-rani" : "text-indigo"}`}>{hosts[l.speaker].name}</span>
                <span className="text-lg leading-relaxed">{l.text}</span>
              </button>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function Doubt({
  episodeId,
  lineId,
  host,
  onStart,
  onResume,
}: {
  episodeId: string;
  lineId?: string;
  host: string;
  onStart: () => void;
  onResume: () => void;
}) {
  const [doubt, setDoubt] = useState<DoubtView | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const audio = useRef<HTMLAudioElement>(null);

  async function ask(recording: Blob) {
    setBusy(true);
    setProblem(null);
    const form = new FormData();
    form.set("audio", recording, "doubt");
    form.set("episodeId", episodeId);
    if (lineId) form.set("lineId", lineId);
    try {
      const answer = await api<DoubtView>("/api/doubt", { method: "POST", form });
      setDoubt(answer);
      if (audio.current && answer.url) {
        audio.current.src = answer.url;
        audio.current.play().catch(() => {});
      }
    } catch (e) {
      setProblem(messageOf(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="max-lg:order-first">
      <h2 className="text-xl font-bold">Ask a doubt</h2>
      <p className="mt-1 mb-3 text-soft">The episode pauses and {host} answers from your chapter.</p>
      <audio ref={audio} />
      <HoldToTalk
        label="Hold and ask"
        busy={busy}
        busyLabel={`${host} is thinking`}
        onStart={() => {
          audio.current?.pause();
          onStart();
        }}
        onRecorded={(r) => void ask(r)}
      />
      <div aria-live="polite">
        {problem && <p className="font-semibold text-rani">{problem}</p>}
        {doubt && (
          <div className="mt-2 space-y-2">
            <p className="text-soft">You asked: {doubt.question}</p>
            <p className="text-lg">
              <span className="font-bold text-rani">{host}: </span>
              {doubt.answer}
            </p>
            {!doubt.inChapter && <p className="text-sm text-soft">Your chapter doesn&apos;t cover this directly.</p>}
            <button
              className="btn btn-plain"
              onClick={() => {
                audio.current?.pause();
                onResume();
              }}
            >
              Back to the episode
            </button>
          </div>
        )}
      </div>
    </section>
  );
}

function Remember({ episode, lines }: { episode: EpisodeView; lines: LineView[] }) {
  const [saving, setSaving] = useState<string | null>(null);

  async function download() {
    setSaving("Preparing the file");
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
    <section>
      <h2 className="text-xl font-bold">Three things to remember</h2>
      <ol className="mt-2 list-decimal space-y-1 pl-5" lang={languageOf(episode.language).code}>
        {episode.recap.map((r) => (
          <li key={r}>{r}</li>
        ))}
      </ol>
      <p className="mt-4">Your quiz on this chapter opens tomorrow in your library.</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Link className="btn btn-plain" href={`/quiz/${episode.chapter.id}`}>
          Open the quiz
        </Link>
        <button className="btn btn-plain" disabled={saving === "Preparing the file"} onClick={() => void download()}>
          {saving === "Preparing the file" ? saving : "Download MP3"}
        </button>
      </div>
      {saving && saving !== "Preparing the file" && <p className="mt-2 text-rani">{saving}</p>}
      <div className="mt-4">
        <TimeTravel days={[1]} />
      </div>
    </section>
  );
}
