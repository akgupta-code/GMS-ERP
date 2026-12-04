"use client";

import { useCallback } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface DaybookReopenDialogProps {
  /** The entry's code, such as `DBK-7`. */
  code: string;
  onConfirm: () => void;
  onOpenChange: (open: boolean) => void;
  open: boolean;
  pending: boolean;
}

/** Confirms a Reopen before the done entry returns to the pending feed. */
export function DaybookReopenDialog({
  code,
  onConfirm,
  onOpenChange,
  open,
  pending,
}: DaybookReopenDialogProps) {
  const cancel = useCallback(() => onOpenChange(false), [onOpenChange]);
  return (
    <Dialog onOpenChange={onOpenChange} open={open}>
      <DialogContent className="erp-mobile-overlay">
        <DialogHeader>
          <DialogTitle>Reopen {code}?</DialogTitle>
        </DialogHeader>
        <DialogFooter>
          <Button disabled={pending} onClick={cancel} variant="outline">
            Cancel
          </Button>
          <Button disabled={pending} onClick={onConfirm}>
            Reopen
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
