import { fetchClient } from "@/lib/api-utils";
import type { ProcessingOverview, ProcessingOverviewPeriod } from "@/types/processing-overview";

/**
 * The processing overview's recent and pending blocks in one read. `today` is the caller's
 * local calendar date and only travels with the `today` period; the signal cancels a
 * superseded period.
 */
export function fetchProcessingOverview(
  userId: string,
  period: ProcessingOverviewPeriod,
  today: string | null,
  signal: AbortSignal
): Promise<ProcessingOverview> {
  const params = new URLSearchParams({ period });
  if (period === "today" && today !== null) {
    params.set("today", today);
  }
  return fetchClient(`/api/processing/overview?${params}`, {
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
    signal,
  });
}
