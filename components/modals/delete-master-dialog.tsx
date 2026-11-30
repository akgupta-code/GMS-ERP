"use client";

import { useCallback } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export function DeleteMasterDialog({
  label,
  open,
  onOpenChange,
  onDelete,
}: {
  label: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDelete: () => void;
}) {
  const cancel = useCallback(() => onOpenChange(false), [onOpenChange]);
  return (
    <Dialog onOpenChange={onOpenChange} open={open}>
      <DialogContent className="erp-mobile-overlay">
        <DialogHeader>
          <DialogTitle>Delete {label}?</DialogTitle>
          <DialogDescription>
            This removes the record from the available master data. Records in use cannot be
            deleted.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button onClick={cancel} variant="outline">
            Cancel
          </Button>
          <Button onClick={onDelete} variant="destructive">
            Delete record
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
