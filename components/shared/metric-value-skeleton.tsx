import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

interface MetricValueSkeletonProps {
  /** Override the height or width a caller's value slot needs. */
  className?: string;
}

/**
 * Value-only placeholder for a metric or card count: the label, the card and its
 * layout stay, only the number is pending.
 */
export function MetricValueSkeleton({ className }: MetricValueSkeletonProps) {
  return <Skeleton aria-hidden="true" className={cn("mt-1 h-7 w-20", className)} />;
}
