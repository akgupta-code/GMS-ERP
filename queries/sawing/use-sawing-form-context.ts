import { useQuery } from "@tanstack/react-query";
import { fetchSawingFormContext } from "@/fetchers/sawing";
import { sawingKeys } from "@/queries/sawing/keys";

/**
 * The sawing form's candidates, source rows and next reference, fetched when the form opens. `enabled`
 * is false while an edit has no draft yet, so the create read does not start for it.
 */
export function useSawingFormContext(userId: string, reference: string | null, enabled = true) {
  return useQuery({
    enabled,
    queryFn: ({ signal }) => fetchSawingFormContext(userId, reference, signal),
    queryKey: sawingKeys.formContext(userId, reference),
  });
}
