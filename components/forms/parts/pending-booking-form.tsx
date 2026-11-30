"use client";

import { ArrowLeftIcon } from "lucide-react";
import { FormContextSkeleton } from "@/components/forms/parts/form-context-state";
import { Button } from "@/components/ui/button";
import { formatFactoryCode } from "@/lib/factory/factory-codes";

interface PendingBookingFormProps {
  backLabel: string;
  heading: string;
  onCancel: () => void;
  /** The booking code, known before its read answers; absent for a create. */
  reference?: string;
}

/** The form's own header while its read is on the way, with the skeleton only in the body. */
export function PendingBookingForm({
  backLabel,
  heading,
  onCancel,
  reference,
}: PendingBookingFormProps) {
  return (
    <div className="erp-preview-form mx-auto flex w-full max-w-6xl flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Button
            aria-label={backLabel}
            onClick={onCancel}
            size="icon-sm"
            type="button"
            variant="ghost"
          >
            <ArrowLeftIcon />
          </Button>
          <h1 className="font-heading font-semibold text-3xl tracking-tight">{heading}</h1>
        </div>
        <code
          aria-atomic="true"
          aria-live="polite"
          className="font-medium font-mono text-sm"
          id="factory-reference-summary"
        >
          {reference ? formatFactoryCode(reference) : "—"}
        </code>
      </div>
      <FormContextSkeleton />
    </div>
  );
}
