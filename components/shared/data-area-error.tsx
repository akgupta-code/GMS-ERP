"use client";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface DataAreaErrorProps {
  className?: string;
  message: string;
  onRetry: () => void;
  /** The surface's existing wording, so adopted panels keep their copy. */
  retryLabel?: string;
}

/**
 * Failure state for a data area that is not a table: overview cards, directory
 * cards and sheet bodies keep their layout and take this in place of the data.
 */
export function DataAreaError({
  className,
  message,
  onRetry,
  retryLabel = "Retry",
}: DataAreaErrorProps) {
  return (
    <div
      className={cn("flex flex-col items-start gap-3 border bg-card p-4", className)}
      role="alert"
    >
      <p className="text-destructive text-sm">{message}</p>
      <Button onClick={onRetry} type="button" variant="outline">
        {retryLabel}
      </Button>
    </div>
  );
}
