"use client";

import { useEffect, useRef, useState } from "react";

interface InfiniteScrollSentinelInput {
  /** Whether reaching the sentinel loads more: a next page exists, none is loading and no load failed. */
  enabled: boolean;
  /** Called when the sentinel comes within `rootMargin` of the scroller's visible edge. */
  onReach: () => void;
  /** Starts the load before the sentinel is on screen. */
  rootMargin?: string;
}

/** The nearest ancestor that scrolls vertically, or `null` when the page itself scrolls. */
function scrollParentOf(node: HTMLElement): HTMLElement | null {
  let parent = node.parentElement;
  while (parent) {
    const { overflowY } = getComputedStyle(parent);
    if (overflowY === "auto" || overflowY === "scroll") return parent;
    parent = parent.parentElement;
  }
  return null;
}

/**
 * Calls `onReach` when a sentinel at the end of a list comes near the visible edge of its scroller.
 * The observer is rebuilt whenever `enabled` changes: an observer reports the sentinel's current
 * position when it starts, so a sentinel still in view after a page lands loads the next one.
 * Returns the ref callback to put on the sentinel element.
 */
export function useInfiniteScrollSentinel({
  enabled,
  onReach,
  rootMargin = "0px 0px 320px 0px",
}: InfiniteScrollSentinelInput) {
  const [node, setNode] = useState<HTMLElement | null>(null);
  const onReachRef = useRef(onReach);

  useEffect(() => {
    onReachRef.current = onReach;
  }, [onReach]);

  useEffect(() => {
    if (!(enabled && node)) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) onReachRef.current();
      },
      { root: scrollParentOf(node), rootMargin }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [enabled, node, rootMargin]);

  return setNode;
}
