"use client";

import { useCallback, useEffect, useEffectEvent, useRef, useState } from "react";
import { useIsMobile } from "@/hooks/use-mobile";
import { SheetHistory, type SheetRegistration } from "@/lib/sheet-history";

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

/**
 * `url` is the address the sheet's history entry is pushed under; see `SheetHistory.open`. A change
 * of `url` moves that same entry in place (`SheetRegistration.setUrl`), so the panel keeps one history
 * item. The returned `restore` pushes a fresh entry for a panel that stays open after its Back popped
 * the old one, so the next Back still closes it instead of leaving the page.
 */
export function useMobileBackNavigation(
  active: boolean,
  onBack: () => void,
  url?: string
): () => void {
  const isMobile = useIsMobile();
  const handleBack = useEffectEvent(onBack);
  const readUrl = useEffectEvent(() => url);
  const [registration, setRegistration] = useState(0);
  const entryRef = useRef<SheetRegistration | undefined>(undefined);

  // `registration` changes only through `restore`, to run this effect again; the body does not read it.
  // biome-ignore lint/correctness/useExhaustiveDependencies: `registration` is the re-registration trigger.
  useEffect(() => {
    if (!(active && isMobile)) {
      return;
    }
    const openedAt = readUrl();
    let disposed = false;
    // Strict Mode replays effects. Do not create an entry for its discarded setup.
    queueMicrotask(() => {
      if (disposed) {
        return;
      }
      navigationHistory ??= new SheetHistory(window);
      entryRef.current = navigationHistory.open(() => handleBack(), openedAt);
    });
    return () => {
      disposed = true;
      entryRef.current?.release();
      entryRef.current = undefined;
    };
  }, [active, isMobile, registration]);

  // The same entry follows a new address in place: no release and no push.
  useEffect(() => {
    if (url !== undefined) {
      entryRef.current?.setUrl(url);
    }
  }, [url]);

  return useCallback(() => setRegistration((count) => count + 1), []);
}
