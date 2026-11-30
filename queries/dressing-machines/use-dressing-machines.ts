import { useQuery } from "@tanstack/react-query";
import { fetchDressingMachines } from "@/fetchers/dressing-machines";
import { dressingMachineKeys } from "@/queries/dressing-machines/keys";

export function useDressingMachines(userId: string, enabled = true) {
  return useQuery({
    enabled,
    queryFn: () => fetchDressingMachines(userId),
    queryKey: dressingMachineKeys.lists(userId),
  });
}
