"use client";

import { useCallback } from "react";
import { TeamAccessForm } from "@/components/forms/team-access-form";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

interface CreateInviteDialogProps {
  onOpenChange: (open: boolean) => void;
  open: boolean;
}

export function CreateInviteDialog({ onOpenChange, open }: CreateInviteDialogProps) {
  const handleCreated = useCallback(() => onOpenChange(false), [onOpenChange]);

  return (
    <Dialog onOpenChange={onOpenChange} open={open}>
      <DialogContent className="erp-mobile-overlay">
        <DialogHeader>
          <DialogTitle>Create invite link</DialogTitle>
        </DialogHeader>
        <TeamAccessForm onCreated={handleCreated} />
      </DialogContent>
    </Dialog>
  );
}
