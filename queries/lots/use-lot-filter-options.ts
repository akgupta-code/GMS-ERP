import { useQuery } from "@tanstack/react-query";
import { fetchLotFilterOptions } from "@/fetchers/lots";
import { lotsKeys } from "@/queries/lots/keys";

/** The quarries, colours, availability and quoted-price options the lot table filters by. */
export function useLotFilterOptions(userId: string) {
  return useQuery({
    queryFn: ({ signal }) => fetchLotFilterOptions(userId, signal),
    queryKey: lotsKeys.filterOptions(userId),
  });
}
