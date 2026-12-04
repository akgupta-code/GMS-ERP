"use client";

import type { Dialog } from "@base-ui/react/dialog";
import { type ComponentProps, useCallback, useEffect, useRef, useState } from "react";
import { Sheet } from "@/components/ui/sheet";
import { useMobileBackNavigation } from "@/hooks/use-mobile-back-navigation";

interface BackDismissibleSheetProps extends ComponentProps<typeof Sheet> {
  /** The address the sheet's history entry is pushed under, when the page writes its own parameters. */
  historyUrl?: string;
}

/**
 * The sheet's exit transition and the overlay's fade run for 200ms and 150ms
 * (`components/ui/sheet.tsx`), so 350ms is a finished exit with a frame or two of slack.
 */
const STUCK_CLOSE_UNMOUNT_MS = 350;

export function BackDismissibleSheet({
  open,
  defaultOpen = false,
  historyUrl,
  onOpenChange,
  onOpenChangeComplete,
  actionsRef: externalActionsRef,
  children,
  ...props
}: BackDismissibleSheetProps) {
  const [uncontrolledOpen, setUncontrolledOpen] = useState(defaultOpen);
  const internalActionsRef = useRef<Dialog.Root.Actions | null>(null);
  const actionsRef = externalActionsRef ?? internalActionsRef;
  const closeOnBack = useCallback(() => actionsRef.current?.close(), [actionsRef]);
  const isOpen = open ?? uncontrolledOpen;
  const wasOpen = useRef(isOpen);
  const stuckCloseTimer = useRef<number | null>(null);

  useMobileBackNavigation(isOpen, closeOnBack, historyUrl);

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
    (nextOpen: boolean, details: Dialog.Root.ChangeEventDetails) => {
      onOpenChange?.(nextOpen, details);
      if (!details.isCanceled) {
        setUncontrolledOpen(nextOpen);
      }
    },
    [onOpenChange]
  );

  return (
    <Sheet
      {...props}
      actionsRef={actionsRef}
      defaultOpen={defaultOpen}
      onOpenChange={handleOpenChange}
      onOpenChangeComplete={handleOpenChangeComplete}
      open={open}
    >
      {children}
    </Sheet>
  );
}
