"use client";
import { useEffect, useRef, useState } from "react";
import { MAX_RECORDING_SECONDS } from "@/lib/config";

const TYPES = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4"];
const HOLD_MS = 450;

/**
 * Hold to talk, or tap to start and tap again to stop. Tapping also covers keyboards,
 * and the first press, when the browser interrupts to ask for the microphone.
 */
export function useHoldToTalk({ onStart, onRecorded }: { onStart?: () => void; onRecorded: (audio: Blob) => void }) {
  const [phase, setPhase] = useState<"idle" | "starting" | "recording">("idle");
  const [seconds, setSeconds] = useState(0);
  const [problem, setProblem] = useState<string | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const pressedAt = useRef(0);
  const discard = useRef(false);

  useEffect(() => {
    // React may run this twice in development, so reset the flag on mount too.
    discard.current = false;
    return () => {
      discard.current = true;
      if (recorder.current?.state === "recording") recorder.current.stop();
    };
  }, []);

  useEffect(() => {
    if (phase !== "recording") return;
    const began = Date.now();
    const timer = setInterval(() => {
      const elapsed = (Date.now() - began) / 1000;
      setSeconds(elapsed);
      if (elapsed >= MAX_RECORDING_SECONDS && recorder.current?.state === "recording") recorder.current.stop();
    }, 100);
    return () => clearInterval(timer);
  }, [phase]);

  async function start() {
    setProblem(null);
    onStart?.();
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setProblem("This browser can't record sound. Open Kitaab FM in Chrome or Safari over https.");
      return;
    }
    setPhase("starting");
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    } catch (error) {
      setPhase("idle");
      setProblem(
        (error as DOMException).name === "NotFoundError"
          ? "No microphone was found. Connect one and try again."
          : "The microphone is blocked. Allow it in your browser's site settings, then try again.",
      );
      return;
    }
    const release = () => stream.getTracks().forEach((t) => t.stop());
    if (discard.current) return release();
    const media = new MediaRecorder(stream, { mimeType: TYPES.find((t) => MediaRecorder.isTypeSupported(t)), audioBitsPerSecond: 48_000 });
    const chunks: Blob[] = [];
    media.ondataavailable = (e) => chunks.push(e.data);
    media.onstop = () => {
      release();
      if (discard.current) return;
      setPhase("idle");
      setSeconds(0);
      const audio = new Blob(chunks, { type: media.mimeType });
      if (audio.size < 1000) setProblem("That was too short to hear. Hold the key while you speak.");
      else onRecorded(audio);
    };
    recorder.current = media;
    media.start();
    setPhase("recording");
  }

  const stop = () => {
    if (recorder.current?.state === "recording") recorder.current.stop();
  };
  const recording = phase === "recording";
  return {
    phase,
    problem,
    share: recording ? seconds / MAX_RECORDING_SECONDS : 0,
    keyProps: {
      onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
      onPointerDown: (e: React.PointerEvent) => {
        if (e.button !== 0) return;
        if (recording) return stop();
        // Starting may scroll the deck into view, which would leave the release outside the key.
        e.currentTarget.setPointerCapture(e.pointerId);
        pressedAt.current = Date.now();
        void start();
      },
      onPointerUp: () => {
        if (recording && Date.now() - pressedAt.current > HOLD_MS) stop();
      },
      onPointerCancel: stop,
      onClick: (e: React.MouseEvent) => {
        if (e.detail !== 0) return; // pointer presses are handled above; this is the keyboard
        if (recording) stop();
        else void start();
      },
    },
  };
}

/** The deck's red record key. */
export function TalkKey({
  talk,
  children,
  busy,
  busyLabel,
  disabled = false,
  narrow = false,
}: {
  talk: ReturnType<typeof useHoldToTalk>;
  children: React.ReactNode;
  busy: boolean;
  busyLabel: string;
  disabled?: boolean;
  /** Shares a phone's width with other keys, so it says less there. */
  narrow?: boolean;
}) {
  const { phase, share } = talk;
  const words = busy
    ? [busyLabel, "Wait"]
    : phase === "recording"
      ? ["Listening. Tap to finish", "Finish"]
      : phase === "starting"
        ? ["Opening the microphone…", "Wait"]
        : null;
  return (
    <button
      type="button"
      className="key grow-[1.7] touch-none overflow-hidden"
      disabled={disabled || busy || phase === "starting"}
      data-down={phase !== "idle" || busy || undefined}
      {...talk.keyProps}
    >
      <span aria-hidden className="absolute inset-x-0 bottom-0 h-1.5 origin-left bg-record" style={{ transform: `scaleX(${share})` }} />
      <span aria-hidden className="size-4 shrink-0 rounded-full bg-record" />
      {words ? (
        <span className="pt-1">
          <span className={narrow ? "max-md:hidden" : ""}>{words[0]}</span>
          {narrow && <span className="md:hidden">{words[1]}</span>}
        </span>
      ) : (
        <span className="pt-1">{children}</span>
      )}
    </button>
  );
}
