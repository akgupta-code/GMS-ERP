"use client";

import { useCallback } from "react";
import { SlabScrapForm } from "@/components/forms/main/slab-scrap-form";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { SlabScrapInput } from "@/types/slab-scrap";

interface SlabScrapDialogProps {
  onOpenChange: (open: boolean) => void;
  onSave: (input: SlabScrapInput) => Promise<void> | void;
  open: boolean;
}

export function SlabScrapDialog({ open, onOpenChange, onSave }: SlabScrapDialogProps) {
  const cancel = useCallback(() => onOpenChange(false), [onOpenChange]);
  return (
    <Dialog onOpenChange={onOpenChange} open={open}>
      <DialogContent className="erp-mobile-overlay max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Record scrap</DialogTitle>
        </DialogHeader>
        <SlabScrapForm onCancel={cancel} onSave={onSave} />
      </DialogContent>
    </Dialog>
  );
}
