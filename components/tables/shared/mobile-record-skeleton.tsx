"use client";

import { Skeleton } from "@/components/ui/skeleton";

const MOBILE_SKELETON_ROWS = [0, 1, 2, 3] as const;

interface MobileRecordSkeletonProps {
  /** Accessible label for the busy list. */
  label: string;
}

/** Placeholder rows for a phone list whose records are still loading. */
export function MobileRecordSkeleton({ label }: MobileRecordSkeletonProps) {
  return (
    <div
      aria-busy="true"
      aria-label={label}
      className="erp-mobile-only erp-mobile-records"
      role="status"
    >
      <div className="flex flex-col gap-2">
        {MOBILE_SKELETON_ROWS.map((row) => (
          <Skeleton className="h-16 w-full" key={row} />
        ))}
      </div>
    </div>
  );
}
