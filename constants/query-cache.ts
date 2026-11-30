/** Cached reads stay fresh for a minute; writes invalidate the keys they change. */
export const QUERY_STALE_TIME_MS = 60_000;

/** Cache entries outlive their last observer for five minutes, so back navigation reuses them. */
export const QUERY_GC_TIME_MS = 5 * 60_000;

/** Retries are for transient failures only, matching React Query's default count. */
export const QUERY_MAX_RETRIES = 3;

/** Badge counts poll every minute while the tab is visible; writes invalidate them sooner. */
export const STAGE_COUNTS_REFETCH_MS = 60_000;
