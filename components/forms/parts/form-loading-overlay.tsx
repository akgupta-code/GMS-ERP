"use client";

import { Loader2Icon } from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

/** A load that finishes inside this window never shows the overlay, so cached reads do not flash it. */
const SHOW_DELAY_MS = 120;
/** Once the overlay is visible it stays up at least this long, however soon the data lands. */
const MIN_VISIBLE_MS = 500;
/** The fade-out before the layer unmounts. Keep the duration class in sync. */
const FADE_MS = 180;

interface FormLoadingOverlayProps {
  children: ReactNode;
  /**
   * Covers the whole area the wrapper fills, not just its content: the wrapper and its body become
   * flex columns that fill their parent. Use it where the parent gives the wrapper the visible height.
   */
  fillArea?: boolean;
  /** True while the form's record or its context is still on the way. */
  loading: boolean;
}

/**
 * Keeps a form on screen while its data loads. The subtree is inert and `aria-busy` from the moment
 * `loading` is true until the layer has faded out, so nothing can be clicked, focused or typed. The
 * layer appears only if the load outlasts SHOW_DELAY_MS, stays for at least MIN_VISIBLE_MS, then
 * fades over FADE_MS (no fade under reduced motion). Render it outside any keyed subtree that
 * remounts when the data lands, or the layer unmounts before it can fade.
 */
export function FormLoadingOverlay({
  children,
  fillArea = false,
  loading,
}: FormLoadingOverlayProps) {
  const [mounted, setMounted] = useState(false);
  const [open, setOpen] = useState(false);
  const shownAt = useRef(0);

  useEffect(() => {
    if (!loading || mounted) return;
    const timer = window.setTimeout(() => {
      shownAt.current = performance.now();
      setMounted(true);
    }, SHOW_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [loading, mounted]);

  useEffect(() => {
    if (!mounted) return;
    if (loading) {
      // The layer mounts transparent and turns opaque on the next frame, so it fades in. A load that
      // restarts during the minimum or the fade brings it back to full opacity here.
      const frame = window.requestAnimationFrame(() => setOpen(true));
      return () => window.cancelAnimationFrame(frame);
    }
    const remaining = MIN_VISIBLE_MS - (performance.now() - shownAt.current);
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let unmount: number | undefined;
    const hide = window.setTimeout(
      () => {
        setOpen(false);
        unmount = window.setTimeout(() => setMounted(false), reduced ? 0 : FADE_MS);
      },
      Math.max(0, remaining)
    );
    return () => {
      window.clearTimeout(hide);
      window.clearTimeout(unmount);
    };
  }, [loading, mounted]);

  const busy = loading || mounted;

  return (
    <div className={cn("relative", fillArea && "flex min-h-0 flex-1 flex-col")}>
      <div aria-busy={busy} className={cn(fillArea && "flex min-h-0 flex-1 flex-col")} inert={busy}>
        {children}
      </div>
      {mounted ? (
        <div
          className={cn(
            "absolute inset-0 z-10 bg-black/50 transition-opacity duration-[180ms] ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none dark:bg-black/60",
            open ? "opacity-100" : "opacity-0"
          )}
        >
          {/* Sticky and never taller than the viewport, so the card stays centred on screen on long forms. */}
          <div className="sticky top-0 flex h-[min(100%,100dvh)] items-center justify-center">
            <div
              aria-live="polite"
              className="inline-flex min-w-[12rem] items-center justify-center gap-3 rounded-[14px] bg-neutral-950 px-6 py-4 text-white shadow-2xl ring-1 ring-white/10 dark:bg-neutral-800 dark:ring-white/15"
              role="status"
            >
              <Loader2Icon aria-hidden="true" className="size-5 animate-spin text-white" />
              <p className="font-medium text-sm text-white/90">Loading data</p>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
