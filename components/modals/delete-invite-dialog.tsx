"use client";

import { useCallback } from "react";
import {
  BackDismissibleDialog,
  BackDismissibleDialogContent,
} from "@/components/modals/shared/back-dismissible-dialog";
import { Button } from "@/components/ui/button";
import { DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

interface DeleteInviteDialogProps {
  error: string | null;
  onConfirm: () => void;
  onOpenChange: (open: boolean) => void;
  open: boolean;
  pending: boolean;
  role: "admin" | "employee" | null;
}

export function DeleteInviteDialog({
  error,
  onConfirm,
  onOpenChange,
  open,
  pending,
  role,
}: DeleteInviteDialogProps) {
  const cancel = useCallback(() => onOpenChange(false), [onOpenChange]);
  return (
    <BackDismissibleDialog onOpenChange={onOpenChange} open={open} pending={pending}>
      <BackDismissibleDialogContent className="erp-mobile-overlay">
        <DialogHeader>
          <DialogTitle>
            Delete this {role === "admin" ? "Admin" : "Employee"} invite link?
          </DialogTitle>
          <DialogDescription>
            This permanently removes the link. It will stop working immediately.
          </DialogDescription>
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
            Delete link
          </Button>
        </DialogFooter>
      </BackDismissibleDialogContent>
    </BackDismissibleDialog>
  );
}
