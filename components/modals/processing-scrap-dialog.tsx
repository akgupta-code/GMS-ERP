"use client";

import { RecycleIcon } from "lucide-react";
import { useCallback, useState } from "react";
import { ProcessingScrapForm } from "@/components/forms/main/processing-scrap-form";
import {
  BackDismissibleDialog,
  BackDismissibleDialogContent,
} from "@/components/modals/shared/back-dismissible-dialog";
import { Button } from "@/components/ui/button";
import { DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import type { FactoryRecord } from "@/lib/factory/data";
import type { SlabScrapInput } from "@/types/slab-scrap";

interface ProcessingScrapDialogProps {
  onSave: (input: SlabScrapInput) => void;
  reason: string;
  scrappedIds: string[];
  slabs: FactoryRecord[];
}

export function ProcessingScrapDialog({
  onSave,
  reason,
  scrappedIds,
  slabs,
}: ProcessingScrapDialogProps) {
  const [open, setOpen] = useState(false);
  const cancel = useCallback(() => setOpen(false), []);
  const save = useCallback(
    (input: SlabScrapInput) => {
      onSave(input);
      setOpen(false);
    },
    [onSave]
  );

  return (
    <BackDismissibleDialog onOpenChange={setOpen} open={open}>
      <DialogTrigger render={<Button size="sm" type="button" variant="outline" />}>
        <RecycleIcon aria-hidden="true" data-icon="inline-start" />
        {scrappedIds.length > 0 ? "Edit scrap" : "Scrap after processing"}
      </DialogTrigger>
      <BackDismissibleDialogContent className="erp-mobile-overlay max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Scrap after processing</DialogTitle>
        </DialogHeader>
        {open ? (
          <ProcessingScrapForm
            initialReason={reason}
            initialSelectedIds={scrappedIds}
            onCancel={cancel}
            onSave={save}
            slabs={slabs}
          />
        ) : null}
      </BackDismissibleDialogContent>
    </BackDismissibleDialog>
  );
}
