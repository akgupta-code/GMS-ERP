"use client";

import { useCallback } from "react";
import { SlabScrapForm } from "@/components/forms/main/slab-scrap-form";
import {
  BackDismissibleDialog,
  BackDismissibleDialogContent,
} from "@/components/modals/shared/back-dismissible-dialog";
import { DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { SlabScrapInput } from "@/types/slab-scrap";

interface SlabScrapDialogProps {
  /** Off on `/scrap/new`, where the route's own history entry is the one Back pops. */
  backDismissible?: boolean;
  onOpenChange: (open: boolean) => void;
  onSave: (input: SlabScrapInput) => Promise<void> | void;
  open: boolean;
  /** True while the stage counts are on the way; Save stays disabled until they land. */
  savePending?: boolean;
}

export function SlabScrapDialog({
  backDismissible,
  savePending = false,
  open,
  onOpenChange,
  onSave,
}: SlabScrapDialogProps) {
  const cancel = useCallback(() => onOpenChange(false), [onOpenChange]);
  return (
    <BackDismissibleDialog
      backDismissible={backDismissible}
      onOpenChange={onOpenChange}
      open={open}
    >
      <BackDismissibleDialogContent className="erp-mobile-overlay max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Record scrap</DialogTitle>
        </DialogHeader>
        <SlabScrapForm onCancel={cancel} onSave={onSave} savePending={savePending} />
      </BackDismissibleDialogContent>
    </BackDismissibleDialog>
  );
}
