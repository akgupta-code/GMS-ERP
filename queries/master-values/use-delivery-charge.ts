import { useQuery } from "@tanstack/react-query";
import { fetchDeliveryCharge } from "@/fetchers/master-values";
import { masterValueKeys } from "@/queries/master-values/keys";
import { MASTER_VALUE_STALE_TIME_MS } from "@/queries/master-values/use-quarry-colours";

/** One carrier/quarry pair's delivery charge; nothing is read until both ids are chosen. */
export function useDeliveryCharge(
  userId: string,
  carrierId: string | null | undefined,
  quarryId: string | null | undefined
) {
  return useQuery({
    enabled: Boolean(carrierId && quarryId),
    queryFn: ({ signal }) => fetchDeliveryCharge(userId, carrierId ?? "", quarryId ?? "", signal),
    queryKey: masterValueKeys.deliveryCharge(userId, carrierId ?? "", quarryId ?? ""),
    staleTime: MASTER_VALUE_STALE_TIME_MS,
  });
}
