"use client";

import { useCallback } from "react";
import {
  BackDismissibleDialog,
  BackDismissibleDialogContent,
} from "@/components/modals/shared/back-dismissible-dialog";
import { Button } from "@/components/ui/button";
import { DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

interface DeleteRecordDialogProps {
  /** The server's refusal, shown in place of the confirmation until the reader retries or cancels. */
  error: string | null;
  onConfirm: () => void;
  onOpenChange: (open: boolean) => void;
  open: boolean;
  pending: boolean;
  /** The record's reference, such as `RCV-7`. */
  reference: string;
}

export function DeleteRecordDialog({
  error,
  onConfirm,
  onOpenChange,
  open,
  pending,
  reference,
}: DeleteRecordDialogProps) {
  const cancel = useCallback(() => onOpenChange(false), [onOpenChange]);
  return (
    <BackDismissibleDialog onOpenChange={onOpenChange} open={open} pending={pending}>
      <BackDismissibleDialogContent className="erp-mobile-overlay">
        <DialogHeader>
          <DialogTitle>Delete {reference}?</DialogTitle>
          <DialogDescription>This cannot be undone.</DialogDescription>
        </DialogHeader>
        {error ? (
          <p className="text-destructive text-sm" role="alert">
            {error}
          </p>
        ) : null}
        <DialogFooter>
          <Button disabled={pending} onClick={cancel} variant="outline">
            Cancel
          </Button>
          <Button disabled={pending} onClick={onConfirm} variant="destructive">
            Delete record
          </Button>
        </DialogFooter>
      </BackDismissibleDialogContent>
    </BackDismissibleDialog>
  );
}
