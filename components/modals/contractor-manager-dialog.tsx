"use client";

import { useCallback } from "react";
import {
  BackDismissibleDialog,
  BackDismissibleDialogContent,
} from "@/components/modals/shared/back-dismissible-dialog";
import { Button } from "@/components/ui/button";
import { DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { ContractorPayment } from "@/types/contractor";

interface ContractorManagerDialogProps {
  deletingPayment: ContractorPayment | null;
  onCancelDeletePayment: () => void;
  onDeletePayment: () => void;
}

export function ContractorManagerDialog({
  deletingPayment,
  onCancelDeletePayment,
  onDeletePayment,
}: ContractorManagerDialogProps) {
  const closePaymentDelete = useCallback(
    (open: boolean) => {
      if (!open) onCancelDeletePayment();
    },
    [onCancelDeletePayment]
  );
  return (
    <BackDismissibleDialog onOpenChange={closePaymentDelete} open={deletingPayment !== null}>
      <BackDismissibleDialogContent className="erp-mobile-overlay">
        <DialogHeader>
          <DialogTitle>Delete this payment?</DialogTitle>
          <DialogDescription>
            This payment will be removed and the contractor balance recalculated.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button onClick={onCancelDeletePayment} variant="outline">
            Cancel
          </Button>
          <Button onClick={onDeletePayment} variant="destructive">
            Delete payment
          </Button>
        </DialogFooter>
      </BackDismissibleDialogContent>
    </BackDismissibleDialog>
  );
}
