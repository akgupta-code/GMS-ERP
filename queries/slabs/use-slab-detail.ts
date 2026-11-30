import { useQuery } from "@tanstack/react-query";
import { fetchSlabDetail } from "@/fetchers/slabs";
import { slabKeys } from "@/queries/slabs/keys";

/** One slab's details sheet, fetched when the sheet opens; idle when no code is known. */
export function useSlabDetail(userId: string, reference: string | undefined) {
  return useQuery({
    enabled: reference !== undefined,
    queryFn: ({ signal }) => fetchSlabDetail(userId, reference ?? "", signal),
    queryKey: slabKeys.detail(userId, reference ?? ""),
  });
}
