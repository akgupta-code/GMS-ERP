import { useQuery } from "@tanstack/react-query";
import { fetchDaybookFormContext } from "@/fetchers/daybook";
import { daybookKeys } from "@/queries/daybook/keys";

/** The entry types the form offers. */
export function useDaybookFormContext(userId: string) {
  return useQuery({
    queryFn: ({ signal }) => fetchDaybookFormContext(userId, signal),
    queryKey: daybookKeys.formContext(userId),
  });
}
