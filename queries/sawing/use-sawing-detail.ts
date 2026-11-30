import { useQuery } from "@tanstack/react-query";
import { fetchSawingDetail } from "@/fetchers/sawing";
import { sawingKeys } from "@/queries/sawing/keys";

/** One sawing job's details sheet; idle when no reference is known. */
export function useSawingDetail(userId: string, reference: string | undefined) {
  return useQuery({
    enabled: reference !== undefined,
    queryFn: ({ signal }) => fetchSawingDetail(userId, reference ?? "", signal),
    queryKey: sawingKeys.detail(userId, reference ?? ""),
  });
}
