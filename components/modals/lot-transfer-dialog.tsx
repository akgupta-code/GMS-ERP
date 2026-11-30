"use client";

import { useCallback } from "react";
import { LotTransferForm } from "@/components/forms/main/lot-transfer-form";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { formatFactoryCode } from "@/lib/factory/factory-codes";
import type { LotTransferInput } from "@/lib/validations/lot-transfer";
import type { LotWriteTargets } from "@/types/lot-form-context";

interface LotTransferDialogProps {
  onOpenChange: (open: boolean) => void;
  onSave: (input: LotTransferInput, targets: LotWriteTargets) => void | Promise<void>;
  sourceLotId: string | null;
}

export function LotTransferDialog({ onOpenChange, onSave, sourceLotId }: LotTransferDialogProps) {
  const cancel = useCallback(() => onOpenChange(false), [onOpenChange]);
  return (
    <Dialog onOpenChange={onOpenChange} open={sourceLotId !== null}>
      <DialogContent
        aria-describedby={undefined}
        className="erp-mobile-overlay max-h-[90dvh] overflow-y-auto sm:max-w-2xl"
      >
        <DialogHeader>
          <DialogTitle>Move slabs · {formatFactoryCode(sourceLotId ?? "")}</DialogTitle>
        </DialogHeader>
        {sourceLotId === null ? null : (
          <LotTransferForm
            key={sourceLotId}
            onCancel={cancel}
            onSave={onSave}
            sourceLotId={sourceLotId}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
