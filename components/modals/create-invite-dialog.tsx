"use client";

import { useCallback } from "react";
import { TeamAccessForm } from "@/components/forms/team-access-form";
import {
  BackDismissibleDialog,
  BackDismissibleDialogContent,
} from "@/components/modals/shared/back-dismissible-dialog";
import { DialogHeader, DialogTitle } from "@/components/ui/dialog";

interface CreateInviteDialogProps {
  onOpenChange: (open: boolean) => void;
  open: boolean;
}

export function CreateInviteDialog({ onOpenChange, open }: CreateInviteDialogProps) {
  const handleCreated = useCallback(() => onOpenChange(false), [onOpenChange]);
  const handleCancel = useCallback(() => onOpenChange(false), [onOpenChange]);

  return (
    <BackDismissibleDialog onOpenChange={onOpenChange} open={open}>
      <BackDismissibleDialogContent className="erp-mobile-overlay">
        <DialogHeader>
          <DialogTitle>Create invite link</DialogTitle>
        </DialogHeader>
        <TeamAccessForm onCancel={handleCancel} onCreated={handleCreated} />
      </BackDismissibleDialogContent>
    </BackDismissibleDialog>
  );
}
