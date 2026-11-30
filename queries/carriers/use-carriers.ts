import { useQuery } from "@tanstack/react-query";
import { fetchCarriers } from "@/fetchers/carriers";
import { carrierKeys } from "@/queries/carriers/keys";

export function useCarriers(userId: string, enabled = true) {
  return useQuery({
    enabled,
    queryFn: () => fetchCarriers(userId),
    queryKey: carrierKeys.lists(userId),
  });
}
