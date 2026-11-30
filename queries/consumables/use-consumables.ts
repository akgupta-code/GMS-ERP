import { useQuery } from "@tanstack/react-query";
import { fetchConsumables } from "@/fetchers/consumables";
import { consumableKeys } from "@/queries/consumables/keys";

export function useConsumables(userId: string, enabled = true) {
  return useQuery({
    enabled,
    queryFn: () => fetchConsumables(userId),
    queryKey: consumableKeys.lists(userId),
  });
}
