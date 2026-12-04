"use client";

import { useEffect, useEffectEvent } from "react";
import { useIsMobile } from "@/hooks/use-mobile";
import { SheetHistory } from "@/lib/sheet-history";

let navigationHistory: SheetHistory | undefined;

export function prepareMobilePageNavigation(onReady: () => void): void {
  if (navigationHistory) navigationHistory.closeForNavigation(onReady);
  else onReady();
}

/**
 * Replaces the current URL without adding a history entry. An open sheet follows the new URL, so
 * closing that sheet still pops its entry.
 */
export function replacePageUrl(url: string): void {
  if (navigationHistory) navigationHistory.replaceUrl(url);
  else window.history.replaceState(window.history.state, "", url);
}

/** `url` is the address the sheet's history entry is pushed under; see `SheetHistory.open`. */
export function useMobileBackNavigation(active: boolean, onBack: () => void, url?: string): void {
  const isMobile = useIsMobile();
  const handleBack = useEffectEvent(onBack);

  useEffect(() => {
    if (!(active && isMobile)) {
      return;
    }
    let disposed = false;
    let release: (() => void) | undefined;
    // Strict Mode replays effects. Do not create an entry for its discarded setup.
    queueMicrotask(() => {
      if (disposed) {
        return;
      }
      navigationHistory ??= new SheetHistory(window);
      release = navigationHistory.open(() => handleBack(), url);
    });
    return () => {
      disposed = true;
      release?.();
    };
  }, [active, isMobile, url]);
}
