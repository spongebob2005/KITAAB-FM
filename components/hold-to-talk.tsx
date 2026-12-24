"use client";
import { useEffect, useRef, useState } from "react";
import { MAX_RECORDING_SECONDS } from "@/lib/config";

const TYPES = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4"];
const HOLD_MS = 450;

/**
 * Hold to talk, or tap to start and tap again to stop. Tapping also covers keyboards,
 * and the first press, when the browser interrupts to ask for the microphone.
 */
export function HoldToTalk({
  label,
  busy,
  busyLabel,
  onStart,
  onRecorded,
}: {
  label: string;
  busy: boolean;
  busyLabel: string;
  onStart?: () => void;
  onRecorded: (audio: Blob) => void;
}) {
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
      if (audio.size < 1000) setProblem("That was too short to hear. Hold the button while you speak.");
      else onRecorded(audio);
    };
    recorder.current = media;
    media.start();
    setPhase("recording");
  }

  const stop = () => recorder.current?.state === "recording" && recorder.current.stop();
  const recording = phase === "recording";

  return (
    <div>
      <button
        type="button"
        disabled={busy || phase === "starting"}
        className={`btn btn-main relative min-h-16 w-full touch-none overflow-hidden px-6 text-lg select-none ${recording ? "ring-4 ring-haldi" : ""}`}
        onContextMenu={(e) => e.preventDefault()}
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          if (recording) return stop();
          pressedAt.current = Date.now();
          void start();
        }}
        onPointerUp={() => {
          if (recording && Date.now() - pressedAt.current > HOLD_MS) stop();
        }}
        onPointerCancel={stop}
        onClick={(e) => {
          if (e.detail !== 0) return; // pointer presses are handled above; this is the keyboard
          if (recording) stop();
          else void start();
        }}
      >
        <span
          aria-hidden
          className="absolute inset-y-0 left-0 w-full origin-left bg-ink/30"
          style={{ transform: `scaleX(${recording ? seconds / MAX_RECORDING_SECONDS : 0})` }}
        />
        <span className="relative">
          {busy ? busyLabel : recording ? "Listening. Release or tap to finish" : phase === "starting" ? "Opening the microphone" : label}
        </span>
      </button>
      <p role="status" className="mt-2 min-h-6 text-sm text-rani">
        {problem}
      </p>
    </div>
  );
}
