"use client";
import Lenis from "lenis";
import { useEffect } from "react";
import { setScroller } from "@/lib/client";

/** The mouse wheel glides instead of stepping. Touch keeps the phone's own scrolling, and reduced motion turns this off. */
export function SmoothScroll() {
  useEffect(() => {
    // Text boxes and the source text still scroll by themselves. A link stops the glide, so the next page opens at its top.
    const lenis = new Lenis({ autoRaf: true, allowNestedScroll: true, stopInertiaOnNavigate: true });
    setScroller(lenis);
    return () => {
      setScroller(null);
      lenis.destroy();
    };
  }, []);
  return null;
}
