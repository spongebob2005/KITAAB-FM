"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { LineView } from "@/lib/views";

const RATE_KEY = "kfm:rate";
const placeKey = (episodeId: string) => `kfm:place:${episodeId}`;
/** Remembered on this device. Private browsing can refuse storage, and then every tape starts at the beginning. */
const recall = (key: string) => {
  try {
    return Number(localStorage.getItem(key)) || 0;
  } catch {
    return 0;
  }
};
const keep = (key: string, value: number) => {
  try {
    if (value) localStorage.setItem(key, String(value));
    else localStorage.removeItem(key);
  } catch {}
};

/** Bulbul speaks roughly this fast; used until a clip's real length is known. */
const MS_PER_CHAR = 75;
export const lengthOf = (l: LineView) => l.durationMs ?? l.text.length * MS_PER_CHAR;

/**
 * Plays one clip per line, back to back. The next clips are fetched ahead so turns
 * follow without a gap, and if a clip isn't recorded yet, playback waits for it.
 * It opens at `startAt`, or else at the line where the listener last stopped, at the speed they last chose.
 */
export function usePlayer(episodeId: string, lines: LineView[], stillGrowing: boolean, refresh: () => void, startAt?: number) {
  const audio = useRef<HTMLAudioElement>(null);
  const loaded = useRef<string | null>(null);
  const seekTo = useRef(0);
  const cache = useRef(new Map<string, string>());
  const [leftOff] = useState(() => {
    if (startAt !== undefined) return startAt;
    const place = recall(placeKey(episodeId));
    return lines[place]?.url ? place : 0;
  });
  const [index, setIndex] = useState(leftOff);
  const [touched, setTouched] = useState(false); // whether they've played or moved since opening the tape
  const [playing, setPlaying] = useState(false);
  const [ranOut, setRanOut] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [rate, setRate] = useState(() => recall(RATE_KEY) || 1);
  const [problem, setProblem] = useState<string | null>(null);

  const line = lines[index] as LineView | undefined;
  const id = line?.id;
  const url = line?.url;
  const hasClip = !!url;
  // The second case: the last line was over before the rest of the tape turned out to be empty.
  const ended = ranOut || (!stillGrowing && lines.length > 0 && index >= lines.length);

  const starts = useMemo(() => {
    const all = [0];
    for (const l of lines) all.push(all.at(-1)! + lengthOf(l));
    return all;
  }, [lines]);

  useEffect(() => {
    const el = audio.current;
    if (!el) return;
    if (!id || !url) {
      el.pause();
      loaded.current = null;
      return;
    }
    if (loaded.current !== id) {
      el.src = cache.current.get(id) ?? url;
      el.currentTime = seekTo.current;
      loaded.current = id;
    }
    el.playbackRate = rate;
    if (!playing) return el.pause();
    el.play().catch((e: DOMException) => {
      if (e.name === "NotAllowedError") setPlaying(false);
    });
    // `url` is re-signed on every poll; only its first arrival matters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, hasClip, playing, rate]);

  useEffect(() => keep(placeKey(episodeId), ended ? 0 : index), [episodeId, index, ended]);
  useEffect(() => keep(RATE_KEY, rate === 1 ? 0 : rate), [rate]);

  useEffect(() => {
    const clips = cache.current;
    let alive = true;
    for (const next of lines.slice(index + 1, index + 3)) {
      if (!next.url || clips.has(next.id)) continue;
      fetch(next.url)
        .then((r) => (r.ok ? r.blob() : Promise.reject(new Error("clip"))))
        .then((blob) => alive && !clips.has(next.id) && clips.set(next.id, URL.createObjectURL(blob)))
        .catch(() => {}); // the player falls back to the link itself
    }
    return () => {
      alive = false;
    };
  }, [index, lines]);
  useEffect(() => {
    const clips = cache.current;
    return () => {
      clips.forEach((u) => URL.revokeObjectURL(u));
      clips.clear();
    };
  }, []);

  const goTo = useCallback((target: number, seconds = 0) => {
    seekTo.current = seconds;
    setProblem(null);
    setTouched(true);
    setRanOut(false);
    setElapsed(seconds);
    setIndex(target);
    if (audio.current) audio.current.currentTime = seconds; // same line: the effect won't reload it
  }, []);

  const jump = useCallback(
    (ms: number) => {
      const last = lines.length - 1;
      if (last < 0) return;
      const found = starts.findIndex((s, i) => i <= last && ms < s + lengthOf(lines[i]));
      const target = found < 0 ? last : found;
      goTo(target, Math.max(0, (ms - starts[target]) / 1000));
    },
    [goTo, lines, starts],
  );

  const finished = !stillGrowing && index >= lines.length - 1;
  return {
    index,
    line,
    playing: playing && !ended,
    ended,
    waiting: playing && !hasClip && !ended,
    resumed: startAt === undefined && leftOff > 0 && !touched,
    rate,
    setRate,
    problem,
    starts,
    positionMs: (starts[Math.min(index, lines.length)] ?? 0) + elapsed * 1000,
    goTo,
    jump,
    play: () => {
      setProblem(null);
      setTouched(true);
      if (ended) goTo(0);
      setPlaying(true);
    },
    pause: () => setPlaying(false),
    audioProps: {
      ref: audio,
      preload: "auto" as const,
      onTimeUpdate: (e: React.SyntheticEvent<HTMLAudioElement>) => setElapsed(e.currentTarget.currentTime),
      onEnded: () => {
        if (finished) {
          setPlaying(false);
          setRanOut(true);
        } else goTo(index + 1);
      },
      onError: () => {
        if (!loaded.current) return;
        loaded.current = null;
        setPlaying(false);
        setProblem("That line wouldn't play. Press play to try again.");
        refresh(); // links to the clips expire, for example in a tab left open overnight
      },
    },
  };
}
