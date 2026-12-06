"use client";

import type { ComponentProps } from "react";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import {
  useBackDismissibleOverlay,
  useMobilePopupFocus,
} from "@/hooks/use-back-dismissible-overlay";

interface BackDismissibleSheetProps extends ComponentProps<typeof Sheet> {
  /** Off when the sheet's close leaves its route: the route's own history entry is the one Back pops. */
  backDismissible?: boolean;
  /** The address the sheet's history entry is pushed under, when the page writes its own parameters. */
  historyUrl?: string;
  /** A write is in flight and the sheet refuses to close, so Back keeps it open. */
  pending?: boolean;
}

export function BackDismissibleSheet({
  actionsRef,
  backDismissible,
  children,
  defaultOpen = false,
  historyUrl,
  onOpenChange,
  onOpenChangeComplete,
  open,
  pending,
  ...props
}: BackDismissibleSheetProps) {
  const overlay = useBackDismissibleOverlay({
    actionsRef,
    backDismissible,
    defaultOpen,
    historyUrl,
    onOpenChange,
    onOpenChangeComplete,
    open,
    pending,
  });
  return (
    <Sheet
      {...props}
      actionsRef={overlay.actionsRef}
      defaultOpen={defaultOpen}
      onOpenChange={overlay.handleOpenChange}
      onOpenChangeComplete={overlay.handleOpenChangeComplete}
      open={open}
    >
      {children}
    </Sheet>
  );
}

/** The sheet's content for a `BackDismissibleSheet`, focusing the popup on mobile. */
export function BackDismissibleSheetContent({
  initialFocus,
  ...props
}: ComponentProps<typeof SheetContent>) {
  const focus = useMobilePopupFocus(initialFocus);
  return <SheetContent {...props} initialFocus={focus.initialFocus} ref={focus.ref} />;
}
