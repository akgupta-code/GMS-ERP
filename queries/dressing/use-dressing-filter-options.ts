import { useQuery } from "@tanstack/react-query";
import { fetchDressingFilterOptions } from "@/fetchers/dressing";
import { dressingKeys } from "@/queries/dressing/keys";

/** The quarries, colours, machines and input types the `/pieces` table filters by. */
export function useDressingFilterOptions(userId: string) {
  return useQuery({
    queryFn: ({ signal }) => fetchDressingFilterOptions(userId, signal),
    queryKey: dressingKeys.filterOptions(userId),
  });
}
