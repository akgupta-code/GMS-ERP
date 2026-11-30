"use client";

import { ArrowLeftIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field";
import { Skeleton } from "@/components/ui/skeleton";
import { ApiError } from "@/lib/api-utils";

/** A form's read landed; the shape follows the form's own layout. */
export function FormContextSkeleton() {
  return (
    <div aria-busy="true" className="flex flex-col gap-4" data-slot="form-context-skeleton">
      <Skeleton className="h-9 w-2/3" />
      <Skeleton className="h-9 w-full" />
      <Skeleton className="h-9 w-full" />
      <Skeleton className="h-24 w-full" />
    </div>
  );
}

/** The form's read failed; the button is the form's own back control, so the view is escapable. */
export function FormContextError({
  backLabel,
  message,
  onCancel,
}: {
  backLabel?: string;
  message: string;
  onCancel?: () => void;
}) {
  return (
    <div className="flex flex-col items-start gap-4">
      <FieldError role="alert">{message}</FieldError>
      {onCancel && backLabel ? (
        <Button aria-label={backLabel} onClick={onCancel} size="sm" type="button" variant="outline">
          {backLabel}
        </Button>
      ) : null}
    </div>
  );
}

interface FormContextPendingProps {
  /** What the back button returns to, e.g. `Back to dressing`. */
  backLabel: string;
  /** The failed read; while `null` the form's own shell is not rendered yet. */
  error: Error | null;
  heading: string;
  onCancel: () => void;
}

/**
 * A form whose context is still loading renders nothing; a failed read shows the form's heading
 * and the reason instead of an empty form.
 */
export function FormContextPending({
  backLabel,
  error,
  heading,
  onCancel,
}: FormContextPendingProps) {
  if (error === null) {
    return null;
  }
  const message = error instanceof ApiError ? error.message : "The form could not be loaded.";
  return (
    <div className="erp-preview-form mx-auto flex w-full max-w-6xl flex-col gap-6">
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
      <FieldError role="alert">{message}</FieldError>
    </div>
  );
}
