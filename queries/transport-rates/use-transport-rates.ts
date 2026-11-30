import { useQuery } from "@tanstack/react-query";
import { fetchTransportRates } from "@/fetchers/transport-rates";
import { transportRateKeys } from "@/queries/transport-rates/keys";

export function useTransportRates(userId: string, enabled = true) {
  return useQuery({
    enabled,
    queryFn: () => fetchTransportRates(userId),
    queryKey: transportRateKeys.lists(userId),
  });
}
