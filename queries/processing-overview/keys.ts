import type { ProcessingOverviewPeriod } from "@/types/processing-overview";

export const processingOverviewKeys = {
  all: ["processing-overview"] as const,
  /** Every period read for the member, the write-invalidation target. */
  current: (userId: string) => [...processingOverviewKeys.all, "current", userId] as const,
  period: (userId: string, period: ProcessingOverviewPeriod, today: string | null) =>
    [...processingOverviewKeys.current(userId), period, period === "today" ? today : null] as const,
};
