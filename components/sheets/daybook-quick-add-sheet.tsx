"use client";

import { useCallback } from "react";
import { DaybookEntryForm } from "@/components/forms/daybook-entry-form";
import { BackDismissibleSheet } from "@/components/sheets/shared/back-dismissible-sheet";
import { SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";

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
  return (
    <BackDismissibleSheet onOpenChange={onOpenChange} open={open}>
      <SheetContent className="erp-mobile-overlay erp-details-sheet">
        <SheetHeader>
          <SheetTitle>New entry</SheetTitle>
        </SheetHeader>
        <div className="erp-details-content min-h-0 flex-1 overflow-y-auto p-5">
          <div className="erp-record-details flex flex-col gap-6">
            <div className="erp-record-details-body flex flex-col gap-6">
              <DaybookEntryForm onCancel={close} onSaved={close} />
            </div>
          </div>
        </div>
      </SheetContent>
    </BackDismissibleSheet>
  );
}
