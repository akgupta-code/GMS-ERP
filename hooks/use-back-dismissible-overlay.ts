"use client";

import type { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import { type RefObject, useCallback, useEffect, useRef, useState } from "react";
import { MOBILE_BREAKPOINT } from "@/hooks/use-mobile";
import { useMobileBackNavigation } from "@/hooks/use-mobile-back-navigation";

/**
 * The sheet and dialog exit transitions run for 200ms, and the overlay fade for 150ms
 * (`components/ui/sheet.tsx`, `components/ui/dialog.tsx`), so 350ms is a finished exit with slack.
 */
const STUCK_CLOSE_UNMOUNT_MS = 350;

export type PopupInitialFocus = DialogPrimitive.Popup.Props["initialFocus"];

export interface BackDismissibleOverlayOptions {
  actionsRef?: RefObject<DialogPrimitive.Root.Actions | null>;
  backDismissible?: boolean;
  defaultOpen?: boolean;
  historyUrl?: string;
  onOpenChange?: (open: boolean, details: DialogPrimitive.Root.ChangeEventDetails) => void;
  onOpenChangeComplete?: (open: boolean) => void;
  open?: boolean;
  pending?: boolean;
}

/**
 * Owns the Back behaviour shared by the mobile sheet and dialog wrappers. Back closes the panel
 * through its own close path. `backDismissible={false}` leaves Back to the route that hosts the
 * panel. `pending` keeps the panel open on Back, because the panel refuses to close mid-write, and
 * a fresh history entry replaces the one Back popped.
 */
export function useBackDismissibleOverlay({
  actionsRef: externalActionsRef,
  backDismissible = true,
  defaultOpen = false,
  historyUrl,
  onOpenChange,
  onOpenChangeComplete,
  open,
  pending = false,
}: BackDismissibleOverlayOptions) {
  const [uncontrolledOpen, setUncontrolledOpen] = useState(defaultOpen);
  const internalActionsRef = useRef<DialogPrimitive.Root.Actions | null>(null);
  const actionsRef = externalActionsRef ?? internalActionsRef;
  const isOpen = open ?? uncontrolledOpen;
  const wasOpen = useRef(isOpen);
  const stuckCloseTimer = useRef<number | null>(null);

  const closeOnBack = () => {
    const actions = actionsRef.current;
    if (pending || actions === null) {
      restoreBackEntry();
      return;
    }
    actions.close();
  };
  const restoreBackEntry = useMobileBackNavigation(
    isOpen && backDismissible,
    closeOnBack,
    historyUrl
  );

  const cancelStuckCloseCheck = useCallback(() => {
    if (stuckCloseTimer.current === null) return;
    window.clearTimeout(stuckCloseTimer.current);
    stuckCloseTimer.current = null;
  }, []);

  // Base UI unmounts a closed dialog only when the popup's exit animation reports completion, and
  // it drops that wait without retrying when the close lands before the popup element is attached
  // (`useAnimationsFinished` returns early for a null ref and `useOpenChangeComplete` does not
  // depend on the element). The root then stays mounted for good, leaving the overlay and popup in
  // the DOM at opacity 0, where they swallow every click until the page reloads. `unmount` is Base
  // UI's own escape hatch for a close that finished without unmounting.
  useEffect(() => {
    const closed = wasOpen.current && !isOpen;
    wasOpen.current = isOpen;
    cancelStuckCloseCheck();
    if (!closed) return;
    stuckCloseTimer.current = window.setTimeout(() => {
      stuckCloseTimer.current = null;
      actionsRef.current?.unmount();
    }, STUCK_CLOSE_UNMOUNT_MS);
    return cancelStuckCloseCheck;
  }, [actionsRef, cancelStuckCloseCheck, isOpen]);

  // A completed exit has already unmounted the portal, so the guard must not unmount again.
  const handleOpenChangeComplete = useCallback(
    (nextOpen: boolean) => {
      if (!nextOpen) cancelStuckCloseCheck();
      onOpenChangeComplete?.(nextOpen);
    },
    [cancelStuckCloseCheck, onOpenChangeComplete]
  );

  const handleOpenChange = useCallback(
    (nextOpen: boolean, details: DialogPrimitive.Root.ChangeEventDetails) => {
      onOpenChange?.(nextOpen, details);
      if (!details.isCanceled) {
        setUncontrolledOpen(nextOpen);
      }
    },
    [onOpenChange]
  );

  return { actionsRef, handleOpenChange, handleOpenChangeComplete };
}

/**
 * On mobile a panel focuses its popup on open. Base UI focuses the first tabbable element for a
 * panel opened without its own trigger, so a text input there opens the keyboard on Android, and
 * the first Back only dismisses it. Desktop keeps Base UI's default, which this mirrors: a touch
 * open focuses the popup, any other open focuses the first tabbable element. The viewport is read
 * when the focus runs, not from `useIsMobile`, whose state is still unset for a panel open on first
 * render. A caller's `initialFocus` still wins.
 */
export function useMobilePopupFocus(initialFocus: PopupInitialFocus) {
  const popupRef = useRef<HTMLDivElement>(null);
  const focusPopup = useCallback((openType: string) => {
    if (window.innerWidth < MOBILE_BREAKPOINT || openType === "touch") return popupRef.current;
    return true;
  }, []);
  return {
    initialFocus: initialFocus ?? focusPopup,
    ref: popupRef,
  };
}
