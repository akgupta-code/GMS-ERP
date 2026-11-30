import { useQuery } from "@tanstack/react-query";
import { fetchContractors } from "@/fetchers/contractors";
import { contractorKeys } from "@/queries/contractors/keys";

export function useContractors(userId: string, enabled = true) {
  return useQuery({
    enabled,
    queryFn: () => fetchContractors(userId),
    queryKey: contractorKeys.lists(userId),
  });
}
