"use client";

import { useCallback, useEffect, useEffectEvent, useRef } from "react";

/** Marks the entry this hook pushes above a form. The app's own entries never carry it. */
const FORM_ROUTE_BACK_KEY = "graniteFormRouteBack";

function isArmedEntry(): boolean {
  return window.history.state?.[FORM_ROUTE_BACK_KEY] === true;
}

interface FormRouteBack {
  /** Runs `navigate` once the form has left the entry it armed, so no form entry is left behind. */
  leave: (navigate: () => void) => void;
}

/**
 * A form route opened with nothing of the app behind it (a refresh, a shared or deep link) has no
 * list entry under it, so Back would leave the app. While `enabled`, this pushes one entry at the
 * same address above the form. Back from that entry lands on the form's own entry, and `onBack`
 * replaces it with the page the form returns to. Leaving through `leave` first pops the extra
 * entry, so the form's entry is the one that the leave replaces. `scope` (the form's query) is
 * recorded on the entry and re-arms the guard when the route moves to another draft.
 */
export function useFormRouteBack(
  enabled: boolean,
  onBack: () => void,
  scope: string
): FormRouteBack {
  const armed = useRef<boolean>(false);
  const backPending = useRef<boolean>(false);
  const handleBack = useEffectEvent(onBack);
  useEffect(() => {
    if (!enabled) return;
    // Strict Mode replays this effect, and a refresh on the armed entry arrives already marked.
    if (!isArmedEntry()) {
      window.history.pushState({ [FORM_ROUTE_BACK_KEY]: true, scope }, "", window.location.href);
    }
    armed.current = true;
    const onPopState = () => {
      if (!armed.current || isArmedEntry()) return;
      armed.current = false;
      handleBack();
    };
    window.addEventListener("popstate", onPopState);
    return () => {
      window.removeEventListener("popstate", onPopState);
      armed.current = false;
    };
  }, [enabled, scope]);
  const leave = useCallback((navigate: () => void) => {
    if (backPending.current) return;
    if (!armed.current) {
      navigate();
      return;
    }
    armed.current = false;
    backPending.current = true;
    window.addEventListener(
      "popstate",
      () => {
        backPending.current = false;
        navigate();
      },
      { once: true }
    );
    window.history.back();
  }, []);
  return { leave };
}
