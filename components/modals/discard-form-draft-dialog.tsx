"use client";

import { useCallback } from "react";
import {
  BackDismissibleDialog,
  BackDismissibleDialogContent,
} from "@/components/modals/shared/back-dismissible-dialog";
import { Button } from "@/components/ui/button";
import { DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

interface DiscardFormDraftDialogProps {
  discardLabel?: string;
  error?: string;
  onDiscard: () => void;
  onOpenChange: (open: boolean) => void;
  open: boolean;
}

export function DiscardFormDraftDialog({
  discardLabel = "Discard draft",
  error,
  onDiscard,
  onOpenChange,
  open,
}: DiscardFormDraftDialogProps) {
  const keepWorking = useCallback(() => onOpenChange(false), [onOpenChange]);
  return (
    <BackDismissibleDialog onOpenChange={onOpenChange} open={open}>
      <BackDismissibleDialogContent className="erp-mobile-overlay">
        <DialogHeader>
          <DialogTitle>Discard this draft?</DialogTitle>
          <DialogDescription>
            This permanently removes your unfinished changes. Saved records will not change.
          </DialogDescription>
        </DialogHeader>
        {Boolean(error) && (
          <p className="text-destructive text-xs" role="alert">
            {error}
          </p>
        )}
        <DialogFooter>
          <Button onClick={keepWorking} type="button" variant="outline">
            Keep draft
          </Button>
          <Button onClick={onDiscard} type="button" variant="destructive">
            {discardLabel}
          </Button>
        </DialogFooter>
      </BackDismissibleDialogContent>
    </BackDismissibleDialog>
  );
}
