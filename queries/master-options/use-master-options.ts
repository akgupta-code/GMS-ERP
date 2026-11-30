import { useQuery } from "@tanstack/react-query";
import { fetchMasterOptions } from "@/fetchers/master-options";
import { masterOptionKeys } from "@/queries/master-options/keys";

/**
 * The member-readable option list used by employees. Admins read the full master category
 * endpoints, which carry usage, versions, and (for transport rates) the charge.
 */
export function useMasterOptions(userId: string, enabled: boolean) {
  return useQuery({
    enabled,
    queryFn: () => fetchMasterOptions(userId),
    queryKey: masterOptionKeys.list(userId),
  });
}
