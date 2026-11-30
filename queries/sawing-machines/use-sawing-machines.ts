import { useQuery } from "@tanstack/react-query";
import { fetchSawingMachines } from "@/fetchers/sawing-machines";
import { sawingMachineKeys } from "@/queries/sawing-machines/keys";

export function useSawingMachines(userId: string, enabled = true) {
  return useQuery({
    enabled,
    queryFn: () => fetchSawingMachines(userId),
    queryKey: sawingMachineKeys.lists(userId),
  });
}
