"use client";

import { useCallback } from "react";
import {
  BackDismissibleDialog,
  BackDismissibleDialogContent,
} from "@/components/modals/shared/back-dismissible-dialog";
import { Button } from "@/components/ui/button";
import { DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

interface DaybookClearHistoryDialogProps {
  /** The server's refusal, shown in place of the confirmation until the reader retries or cancels. */
  error: string | null;
  onConfirm: () => void;
  onOpenChange: (open: boolean) => void;
  open: boolean;
  pending: boolean;
}

/** Clear history: every done entry and its photos are deleted now. Pending entries are kept. */
export function DaybookClearHistoryDialog({
  error,
  onConfirm,
  onOpenChange,
  open,
  pending,
}: DaybookClearHistoryDialogProps) {
  const cancel = useCallback(() => onOpenChange(false), [onOpenChange]);
  return (
    <BackDismissibleDialog onOpenChange={onOpenChange} open={open}>
      <BackDismissibleDialogContent className="erp-mobile-overlay">
        <DialogHeader>
          <DialogTitle>Clear history?</DialogTitle>
          <DialogDescription>
            This permanently deletes all done entries and their photos. This cannot be undone.
          </DialogDescription>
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
            Clear history
          </Button>
        </DialogFooter>
      </BackDismissibleDialogContent>
    </BackDismissibleDialog>
  );
}
