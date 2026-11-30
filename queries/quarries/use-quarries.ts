import { useQuery } from "@tanstack/react-query";
import { fetchQuarries } from "@/fetchers/quarries";
import { quarryKeys } from "@/queries/quarries/keys";

export function useQuarries(userId: string, enabled = true) {
  return useQuery({
    enabled,
    queryFn: () => fetchQuarries(userId),
    queryKey: quarryKeys.lists(userId),
  });
}
