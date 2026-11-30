import { useQuery } from "@tanstack/react-query";
import { fetchBlockFormContext } from "@/fetchers/purchases";
import { blockFormKeys } from "@/queries/purchases/keys";

/** The block purchase edit form's own block, receipt line and derived status. */
export function useBlockFormContext(userId: string, blockCode: string) {
  return useQuery({
    queryFn: ({ signal }) => fetchBlockFormContext(userId, blockCode, signal),
    queryKey: blockFormKeys.block(userId, blockCode),
  });
}
