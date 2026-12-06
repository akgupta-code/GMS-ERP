"use client";

import { useCallback, useRef } from "react";
import { DaybookEntryForm } from "@/components/forms/daybook-entry-form";
import {
  BackDismissibleSheet,
  BackDismissibleSheetContent,
} from "@/components/sheets/shared/back-dismissible-sheet";
import { SheetHeader, SheetTitle } from "@/components/ui/sheet";

interface DaybookQuickAddSheetProps {
  onOpenChange: (open: boolean) => void;
  open: boolean;
}

/**
 * Logs a new entry. The form mounts with the sheet, so each opening starts a new draft with its
 * own request id.
 */
export function DaybookQuickAddSheet({ onOpenChange, open }: DaybookQuickAddSheetProps) {
  const close = useCallback(() => onOpenChange(false), [onOpenChange]);
  const titleRef = useRef<HTMLHeadingElement>(null);
  return (
    <BackDismissibleSheet onOpenChange={onOpenChange} open={open}>
      <BackDismissibleSheetContent
        className="erp-mobile-overlay erp-details-sheet"
        initialFocus={titleRef}
      >
        <SheetHeader>
          <SheetTitle ref={titleRef} tabIndex={-1}>
            New entry
          </SheetTitle>
        </SheetHeader>
        <div className="erp-details-content min-h-0 flex-1 overflow-y-auto p-5">
          <DaybookEntryForm onCancel={close} onSaved={close} />
        </div>
      </BackDismissibleSheetContent>
    </BackDismissibleSheet>
  );
}
