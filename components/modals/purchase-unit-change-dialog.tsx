"use client";

import { useCallback } from "react";
import {
  BackDismissibleDialog,
  BackDismissibleDialogContent,
} from "@/components/modals/shared/back-dismissible-dialog";
import { Button } from "@/components/ui/button";
import { DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { formatFactoryCode } from "@/lib/factory/factory-codes";

/** One block's amount before and after the pricing method changes, as the form displays them. */
export interface PurchaseUnitChangeRow {
  code: string;
  from: string;
  to: string;
}

interface PurchaseUnitChangeDialogProps {
  onConfirm: () => void;
  onOpenChange: (open: boolean) => void;
  open: boolean;
  pending: boolean;
  rows: readonly PurchaseUnitChangeRow[];
  /** The pricing method the purchase changes to, such as `Lump sum`. */
  unit: string;
}

export function PurchaseUnitChangeDialog({
  onConfirm,
  onOpenChange,
  open,
  pending,
  rows,
  unit,
}: PurchaseUnitChangeDialogProps) {
  const cancel = useCallback(() => onOpenChange(false), [onOpenChange]);
  return (
    <BackDismissibleDialog onOpenChange={onOpenChange} open={open} pending={pending}>
      <BackDismissibleDialogContent className="erp-mobile-overlay">
        <DialogHeader>
          <DialogTitle>Change pricing method to {unit}?</DialogTitle>
        </DialogHeader>
        <ul className="flex flex-col gap-2 text-sm tabular-nums">
          {rows.map((row) => (
            <li className="flex items-center justify-between gap-3" key={row.code}>
              <span className="font-medium font-mono text-xs">{formatFactoryCode(row.code)}</span>
              <span>
                {row.from} → {row.to}
              </span>
            </li>
          ))}
        </ul>
        <DialogFooter>
          <Button disabled={pending} onClick={cancel} variant="outline">
            Cancel
          </Button>
          <Button disabled={pending} onClick={onConfirm}>
            Save changes
          </Button>
        </DialogFooter>
      </BackDismissibleDialogContent>
    </BackDismissibleDialog>
  );
}
