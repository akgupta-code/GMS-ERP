import { Skeleton } from "@/components/ui/skeleton";

/** The canvas chunk's fallback: a few node cards in the flow's shape. */
export function TraceCanvasSkeleton() {
  return (
    <div aria-hidden="true" className="flex h-full w-full items-center gap-8 overflow-hidden p-6">
      <Skeleton className="h-28 w-56 shrink-0" />
      <Skeleton className="h-28 w-56 shrink-0" />
      <Skeleton className="h-28 w-56 shrink-0" />
      <Skeleton className="h-28 w-56 shrink-0" />
    </div>
  );
}
