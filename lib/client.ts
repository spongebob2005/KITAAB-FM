"use client";
import type Lenis from "lenis";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import type { LanguageId, Minutes } from "./config";
import type { Me } from "./listener";
import { DAYS_COOKIE, MAX_TRAVEL_DAYS } from "./session";

/** Calls the API and throws its plain-language message on failure. */
export async function api<T>(url: string, init?: Omit<RequestInit, "body"> & { json?: unknown; form?: FormData }): Promise<T> {
  const { json, form, ...rest } = init ?? {};
  let response: Response;
  try {
    response = await fetch(url, {
      ...rest,
      ...(json !== undefined && { body: JSON.stringify(json), headers: { "content-type": "application/json" } }),
      ...(form && { body: form }),
    });
  } catch {
    throw new Error("No connection. Check your internet and try again.");
  }
  if (response.status === 204) return undefined as T;
  const data = await response.json().catch(() => null);
  if (!response.ok) throw new Error(data?.error ?? "Something broke on our side. Try again.");
  return data as T;
}

export const messageOf = (error: unknown) => (error instanceof Error ? error.message : "Something went wrong. Try again.");

/**
 * Loads a URL and keeps polling while `pollEvery` returns a delay. Pass a function
 * defined outside the component, so it doesn't restart the request on every render.
 */
export function useApi<T>(url: string | null, pollEvery?: (data: T) => number | null) {
  const [state, setState] = useState<{ url: string | null; data?: T; error?: string }>({ url });
  const [round, setRound] = useState(0);
  useEffect(() => {
    if (!url) return;
    let alive = true;
    let timer: ReturnType<typeof setTimeout>;
    const run = async () => {
      try {
        const data = await api<T>(url);
        if (!alive) return;
        setState({ url, data });
        const wait = pollEvery?.(data);
        if (wait) timer = setTimeout(run, wait);
      } catch (error) {
        if (!alive) return;
        setState((s) => ({ url, data: s.url === url ? s.data : undefined, error: messageOf(error) }));
        if (pollEvery) timer = setTimeout(run, 6000);
      }
    };
    void run();
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [url, pollEvery, round]);
  const reload = useCallback(() => setRound((r) => r + 1), []);
  const current = state.url === url ? state : { data: undefined, error: undefined };
  return { data: current.data, error: current.error, reload };
}

type Tape = { title: string; language: LanguageId | null; minutes?: Minutes };
/** Tapes already seen, by episode or chapter, so the next page can draw one before its data arrives. */
export const seenTapes = new Map<string, Tape>();

let me: Me | null = null;
const watchers = new Set<() => void>();
/** The header loads this with the library and everything else follows, so a new face shows everywhere at once. */
export function setMe(next: Me | null) {
  if (next?.name === me?.name && next?.avatar === me?.avatar) return;
  me = next;
  watchers.forEach((tell) => tell());
}
const watchMe = (tell: () => void) => {
  watchers.add(tell);
  return () => void watchers.delete(tell);
};
export const useMe = () => useSyncExternalStore(watchMe, () => me, () => null);

let scroller: Lenis | null = null;
export const setScroller = (lenis: Lenis | null) => {
  scroller = lenis;
};
/** Whether the page is gliding, so following along can leave a reader's own scroll alone. */
export const isGliding = () => scroller?.isScrolling === "smooth";

/** Brings an element to the top or the middle of the page, at once for people who prefer reduced motion. */
export function glideTo(el: HTMLElement, block: "start" | "center") {
  if (!scroller) return el.scrollIntoView({ block, behavior: "instant" });
  const { scrollPaddingTop, scrollPaddingBottom } = getComputedStyle(document.documentElement);
  const room = window.innerHeight - (parseFloat(scrollPaddingTop) || 0) - (parseFloat(scrollPaddingBottom) || 0);
  scroller.scrollTo(el, { offset: block === "center" ? -Math.max(room - el.offsetHeight, 0) / 2 : 0 });
}

const readDays = () => {
  const n = Number(document.cookie.match(new RegExp(`${DAYS_COOKIE}=(\\d+)`))?.[1] ?? 0);
  return Math.min(n, MAX_TRAVEL_DAYS);
};
const never = () => () => {};

/** How far ahead the demo clock is set. */
export const useDaysAhead = () => useSyncExternalStore(never, readDays, () => 0);

/** Moves the demo clock, then reloads so every page agrees on the date. */
export function travelTo(days: number) {
  document.cookie = `${DAYS_COOKIE}=${Math.min(days, MAX_TRAVEL_DAYS)}; path=/; max-age=${days > 0 ? 86400 : 0}; samesite=lax`;
  window.location.reload();
}
