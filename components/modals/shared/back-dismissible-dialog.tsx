"use client";

import type { ComponentProps } from "react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import {
  useBackDismissibleOverlay,
  useMobilePopupFocus,
} from "@/hooks/use-back-dismissible-overlay";

interface BackDismissibleDialogProps extends ComponentProps<typeof Dialog> {
  /** Off when the dialog's close leaves its route: the route's own history entry is the one Back pops. */
  backDismissible?: boolean;
  /** A write is in flight and the dialog refuses to close, so Back keeps it open. */
  pending?: boolean;
}

export function BackDismissibleDialog({
  actionsRef,
  backDismissible,
  children,
  defaultOpen = false,
  onOpenChange,
  onOpenChangeComplete,
  open,
  pending,
  ...props
}: BackDismissibleDialogProps) {
  const overlay = useBackDismissibleOverlay({
    actionsRef,
    backDismissible,
    defaultOpen,
    onOpenChange,
    onOpenChangeComplete,
    open,
    pending,
  });
  return (
    <Dialog
      {...props}
      actionsRef={overlay.actionsRef}
      defaultOpen={defaultOpen}
      onOpenChange={overlay.handleOpenChange}
      onOpenChangeComplete={overlay.handleOpenChangeComplete}
      open={open}
    >
      {children}
    </Dialog>
  );
}

/** The dialog's content for a `BackDismissibleDialog`, focusing the popup on mobile. */
export function BackDismissibleDialogContent({
  initialFocus,
  ...props
}: ComponentProps<typeof DialogContent>) {
  const focus = useMobilePopupFocus(initialFocus);
  return <DialogContent {...props} initialFocus={focus.initialFocus} ref={focus.ref} />;
}
