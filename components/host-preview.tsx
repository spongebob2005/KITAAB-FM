"use client";
import { useEffect, useRef, useState } from "react";
import { PauseIcon, PlayIcon } from "@/components/icons";
import { styleOf, type StyleId } from "@/lib/config";

/** Plays a line in each host's voice, one after the other. Only one pair talks at a time. */
export function useHostPreview() {
  const audio = useRef<HTMLAudioElement | null>(null);
  const [talking, setTalking] = useState<StyleId | null>(null);
  const stop = () => {
    audio.current?.pause();
    audio.current = null;
    setTalking(null);
  };
  useEffect(() => () => audio.current?.pause(), []);
  const start = (style: StyleId) => {
    stop();
    const { A, B } = styleOf(style).hosts;
    const player = new Audio(`/voices/${A.voice}.mp3`);
    const over = () => audio.current === player && stop();
    player.onerror = over;
    player.onended = () => {
      player.onended = over;
      player.src = `/voices/${B.voice}.mp3`;
      player.play().catch(over);
    };
    audio.current = player;
    setTalking(style);
    player.play().catch(over);
  };
  return { talking, toggle: (style: StyleId) => (talking === style ? stop() : start(style)) };
}

export function HostPreview({ style, preview }: { style: StyleId; preview: ReturnType<typeof useHostPreview> }) {
  const { A, B } = styleOf(style).hosts;
  const on = preview.talking === style;
  return (
    // Sits above the card's own hit area, so listening doesn't choose.
    <button type="button" className="link relative z-10 inline-flex min-h-11 items-center gap-1.5" onClick={() => preview.toggle(style)}>
      {on ? <PauseIcon className="mb-1 size-4" /> : <PlayIcon className="mb-1 size-4" />}
      {on ? "Stop" : "Hear their voices"}
      <span className="sr-only">
        : {A.name} and {B.name}
      </span>
    </button>
  );
}
