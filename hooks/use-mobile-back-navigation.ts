"use client";

import { useEffect, useEffectEvent } from "react";
import { useIsMobile } from "@/hooks/use-mobile";
import { SheetHistory } from "@/lib/sheet-history";

let navigationHistory: SheetHistory | undefined;

export function prepareMobilePageNavigation(onReady: () => void): void {
  if (navigationHistory) navigationHistory.closeForNavigation(onReady);
  else onReady();
}

export function useMobileBackNavigation(active: boolean, onBack: () => void): void {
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
      release = navigationHistory.open(() => handleBack());
    });
    return () => {
      disposed = true;
      release?.();
    };
  }, [active, isMobile]);
}
