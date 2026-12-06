"use client";

import { useCallback, useState } from "react";
import {
  BackDismissibleDialog,
  BackDismissibleDialogContent,
} from "@/components/modals/shared/back-dismissible-dialog";
import { Button } from "@/components/ui/button";
import { DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { FieldError } from "@/components/ui/field";
import { formatFactoryCode } from "@/lib/factory/factory-codes";

interface CancelSaleBookingDialogProps {
  bookingId: string;
  onCancelBooking: () => void | Promise<void>;
  onOpenChange: (open: boolean) => void;
  open: boolean;
}

export function CancelSaleBookingDialog({
  bookingId,
  onCancelBooking,
  onOpenChange,
  open,
}: CancelSaleBookingDialogProps) {
  const [error, setError] = useState<string | null>(null);
  const close = useCallback(() => onOpenChange(false), [onOpenChange]);
  const confirm = useCallback(async () => {
    setError(null);
    try {
      await onCancelBooking();
      onOpenChange(false);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to cancel this booking.");
    }
  }, [onCancelBooking, onOpenChange]);
  return (
    <BackDismissibleDialog onOpenChange={onOpenChange} open={open}>
      <BackDismissibleDialogContent className="erp-mobile-overlay">
        <DialogHeader>
          <DialogTitle>Cancel {formatFactoryCode(bookingId)}?</DialogTitle>
          <DialogDescription>
            Release only this booking's remaining saved and proposed slab reservations back to
            inventory. Completed dispatches and their sale amounts remain unchanged. The cancelled
            booking stays in history.
          </DialogDescription>
        </DialogHeader>
        {error !== null && <FieldError role="alert">{error}</FieldError>}
        <DialogFooter>
          <Button onClick={close} variant="outline">
            Keep booking
          </Button>
          <Button onClick={confirm} variant="destructive">
            Cancel booking
          </Button>
        </DialogFooter>
      </BackDismissibleDialogContent>
    </BackDismissibleDialog>
  );
}
