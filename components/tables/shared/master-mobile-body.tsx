"use client";

import type { ReactNode } from "react";
import { DataAreaError } from "@/components/shared/data-area-error";
import { Skeleton } from "@/components/ui/skeleton";

interface MasterMobileBodyProps {
  children: ReactNode;
  /** The category list's failure; shown in place of the cards. */
  loadError?: string | null;
  /** True while the category list is still arriving. */
  loading?: boolean;
  onRetry: () => void;
  /** Placeholder cards while loading. */
  rows?: number;
}

/**
 * The mobile master list's body: its cards, a few placeholder cards while the
 * category list loads, or the error with Retry. The empty state lives in the
 * children, so it can only render once the list has settled.
 */
export function MasterMobileBody({
  children,
  loadError = null,
  loading = false,
  onRetry,
  rows = 3,
}: MasterMobileBodyProps) {
  if (loading) {
    const indexes = Array.from({ length: rows }, (_, index) => index);
    return (
      <div className="flex flex-col gap-3" data-slot="master-mobile-skeleton">
        {indexes.map((index) => (
          <div className="flex flex-col gap-3 border bg-card p-4" key={index}>
            <Skeleton aria-hidden="true" className="h-4 w-32" />
            <div className="grid grid-cols-2 gap-3">
              <Skeleton aria-hidden="true" className="h-3 w-20" />
              <Skeleton aria-hidden="true" className="h-3 w-16" />
            </div>
            <Skeleton aria-hidden="true" className="h-8 w-24 self-end" />
          </div>
        ))}
      </div>
    );
  }
  if (loadError) {
    return <DataAreaError message={loadError} onRetry={onRetry} retryLabel="Try again" />;
  }
  return <div className="flex flex-col gap-3">{children}</div>;
}
