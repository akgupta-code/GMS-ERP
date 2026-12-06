"use client";

import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { useInfiniteScrollSentinel } from "@/hooks/use-infinite-scroll-sentinel";

interface DaybookRetryProps {
  message: string;
  onRetry: () => void;
}

/** A failed load's message and Try again. */
export function DaybookRetry({ message, onRetry }: DaybookRetryProps) {
  return (
    <div className="flex flex-col items-center gap-3">
      <p className="text-destructive text-sm" role="alert">
        {message}
      </p>
      <Button onClick={onRetry} size="sm" variant="outline">
        Try again
      </Button>
    </div>
  );
}

interface DaybookLoadMoreProps {
  /** Shown with Try again when the next page fails. */
  errorMessage: string;
  /** A next page exists. */
  hasMore: boolean;
  /** The last next-page load failed; scrolling does not retry it on its own. */
  isError: boolean;
  isFetching: boolean;
  loadingLabel: string;
  onLoadMore: () => void;
  onRetry: () => void;
}

/**
 * The end of a list that loads by scrolling. A sentinel near the end fetches the next page as it
 * comes into view; while a page loads, a spinner shows, and a failed page shows Try again.
 */
export function DaybookLoadMore({
  errorMessage,
  hasMore,
  isError,
  isFetching,
  loadingLabel,
  onLoadMore,
  onRetry,
}: DaybookLoadMoreProps) {
  const sentinelRef = useInfiniteScrollSentinel({
    enabled: hasMore && !isFetching && !isError,
    onReach: onLoadMore,
  });
  if (!(hasMore || isFetching || isError)) return null;
  return (
    <div className="flex flex-col items-center gap-3">
      {hasMore ? <div aria-hidden="true" ref={sentinelRef} /> : null}
      {isFetching ? <Spinner aria-label={loadingLabel} className="text-muted-foreground" /> : null}
      {isError ? <DaybookRetry message={errorMessage} onRetry={onRetry} /> : null}
    </div>
  );
}
