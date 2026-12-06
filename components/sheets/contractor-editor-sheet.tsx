"use client";

import { useCallback } from "react";
import { ContractorMasterForm } from "@/components/forms/master/contractor-master-form";
import {
  BackDismissibleSheet,
  BackDismissibleSheetContent,
} from "@/components/sheets/shared/back-dismissible-sheet";
import { SheetHeader, SheetTitle } from "@/components/ui/sheet";
import type { MasterRecord } from "@/lib/masters/master-data";

interface ContractorEditorSheetProps {
  activeContractor: MasterRecord | null;
  editingContractor: MasterRecord | null | undefined;
  onCancelContractor: () => void;
  onSaveContractor: (record: MasterRecord) => void;
}

export function ContractorEditorSheet({
  activeContractor,
  editingContractor,
  onCancelContractor,
  onSaveContractor,
}: ContractorEditorSheetProps) {
  let contractorTitle = "Add contractor";
  if (editingContractor) contractorTitle = "Edit contractor";
  else if (activeContractor) contractorTitle = "Change contractor";
  const closeContractor = useCallback(
    (open: boolean) => {
      if (!open) onCancelContractor();
    },
    [onCancelContractor]
  );

  return (
    <BackDismissibleSheet onOpenChange={closeContractor} open={editingContractor !== undefined}>
      <BackDismissibleSheetContent className="erp-mobile-overlay erp-details-sheet">
        <SheetHeader>
          <SheetTitle>{contractorTitle}</SheetTitle>
        </SheetHeader>
        {editingContractor === undefined ? null : (
          <ContractorMasterForm
            key={editingContractor?.id ?? "new-contractor"}
            onCancel={onCancelContractor}
            onSave={onSaveContractor}
            record={editingContractor ?? undefined}
          />
        )}
      </BackDismissibleSheetContent>
    </BackDismissibleSheet>
  );
}
