"use client";

import { useCallback } from "react";
import { InventoryOrganiseForm } from "@/components/forms/main/inventory-organise-form";
import {
  BackDismissibleDialog,
  BackDismissibleDialogContent,
} from "@/components/modals/shared/back-dismissible-dialog";
import { DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { formatFactoryCode } from "@/lib/factory/factory-codes";
import type { LotAllocationInput } from "@/lib/validations/lot-allocation";
import type { FactoryWriteTarget } from "@/types/factory-edit-record";

interface InventoryOrganiseDialogProps {
  blockCode: string | null;
  onCreateLot: (selectedIds: string[]) => void;
  onOpenChange: (open: boolean) => void;
  onSave: (input: LotAllocationInput, target?: FactoryWriteTarget) => void | Promise<void>;
}

export function InventoryOrganiseDialog({
  blockCode,
  onCreateLot,
  onOpenChange,
  onSave,
}: InventoryOrganiseDialogProps) {
  const cancel = useCallback(() => onOpenChange(false), [onOpenChange]);
  return (
    <BackDismissibleDialog onOpenChange={onOpenChange} open={blockCode !== null}>
      <BackDismissibleDialogContent
        aria-describedby={undefined}
        className="erp-mobile-overlay max-h-[90dvh] overflow-y-auto sm:max-w-2xl"
      >
        <DialogHeader className="pr-8">
          <DialogTitle>Organise slabs · {formatFactoryCode(blockCode ?? "")}</DialogTitle>
        </DialogHeader>
        {blockCode !== null && (
          <InventoryOrganiseForm
            blockCode={blockCode}
            key={blockCode}
            onCancel={cancel}
            onCreateLot={onCreateLot}
            onSave={onSave}
          />
        )}
      </BackDismissibleDialogContent>
    </BackDismissibleDialog>
  );
}
