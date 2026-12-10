"use client";

import { useCallback } from "react";
import {
  BackDismissibleDialog,
  BackDismissibleDialogContent,
} from "@/components/modals/shared/back-dismissible-dialog";
import { Button } from "@/components/ui/button";
import { DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

interface SuspendMemberDialogProps {
  error: string | null;
  /** The name the member is shown by. */
  name: string | null;
  onConfirm: () => void;
  onOpenChange: (open: boolean) => void;
  open: boolean;
  pending: boolean;
}

export function SuspendMemberDialog({
  error,
  name,
  onConfirm,
  onOpenChange,
  open,
  pending,
}: SuspendMemberDialogProps) {
  const cancel = useCallback(() => onOpenChange(false), [onOpenChange]);
  return (
    <BackDismissibleDialog onOpenChange={onOpenChange} open={open} pending={pending}>
      <BackDismissibleDialogContent className="erp-mobile-overlay">
        <DialogHeader>
          <DialogTitle>Suspend {name ?? "this member"}?</DialogTitle>
          <DialogDescription>They lose access until you reactivate them.</DialogDescription>
        </DialogHeader>
        {Boolean(error) && (
          <p className="text-destructive text-sm" role="alert">
            {error}
          </p>
        )}
        <DialogFooter>
          <Button disabled={pending} onClick={cancel} type="button" variant="outline">
            Cancel
          </Button>
          <Button disabled={pending} onClick={onConfirm} type="button" variant="destructive">
            Suspend
          </Button>
        </DialogFooter>
      </BackDismissibleDialogContent>
    </BackDismissibleDialog>
  );
}
