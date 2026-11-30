import { useQuery } from "@tanstack/react-query";
import { fetchDressingDetail } from "@/fetchers/dressing";
import { dressingKeys } from "@/queries/dressing/keys";

/** One dressing entry's details sheet; idle when no reference is known. */
export function useDressingDetail(userId: string, reference: string | undefined) {
  return useQuery({
    enabled: reference !== undefined,
    queryFn: ({ signal }) => fetchDressingDetail(userId, reference ?? "", signal),
    queryKey: dressingKeys.detail(userId, reference ?? ""),
  });
}
