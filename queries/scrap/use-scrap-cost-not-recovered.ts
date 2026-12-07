import { useQuery } from "@tanstack/react-query";
import { fetchScrapCostNotRecovered } from "@/fetchers/scrap";
import { scrapKeys } from "@/queries/scrap/keys";
import type { ScrapCostNotRecovered, ScrapCostNotRecoveredParams } from "@/types/scrap";

/**
 * The cost not recovered by the donors the params name, for administrators. Idle for everyone else
 * and while the params name nothing. No previous value is kept: a sheet that changes its record
 * must never show the last record's figure.
 */
export function useScrapCostNotRecovered(
  userId: string,
  params: ScrapCostNotRecoveredParams,
  enabled: boolean
) {
  const named =
    params.scrapIds.length + params.processingNumbers.length + params.slabCodes.length > 0;
  return useQuery({
    enabled: enabled && named,
    queryFn: ({ signal }) => fetchScrapCostNotRecovered(userId, params, signal),
    queryKey: scrapKeys.costNotRecoveredPage(userId, params),
  });
}

/** The lost cost of the donors in `losses`, summed in rupees. */
export function sumCostNotRecovered(losses: ScrapCostNotRecovered[] | undefined): number {
  return (losses ?? []).reduce((total, loss) => total + loss.amount, 0);
}

/** The lost cost of each scrap entry in `losses`, keyed by the entry's id. */
export function costNotRecoveredByScrap(
  losses: ScrapCostNotRecovered[] | undefined
): Map<string, number> {
  const totals = new Map<string, number>();
  for (const loss of losses ?? []) {
    totals.set(loss.scrapId, (totals.get(loss.scrapId) ?? 0) + loss.amount);
  }
  return totals;
}
