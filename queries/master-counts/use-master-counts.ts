import { useQuery } from "@tanstack/react-query";
import { fetchMasterCounts } from "@/fetchers/master-counts";
import { masterCountKeys } from "@/queries/master-counts/keys";

/** The `/masters` directory's one read: every category's count in a single request. */
export function useMasterCounts(userId: string) {
  return useQuery({
    queryFn: () => fetchMasterCounts(userId),
    queryKey: masterCountKeys.list(userId),
  });
}
