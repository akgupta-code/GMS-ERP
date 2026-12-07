import { useQuery } from "@tanstack/react-query";
import { fetchDressingFormContext } from "@/fetchers/dressing";
import { dressingKeys } from "@/queries/dressing/keys";

/**
 * The dressing form's candidates, source rows and next reference, fetched when the form opens. `enabled`
 * is false while an edit has no draft yet, so the create read does not start for it.
 */
export function useDressingFormContext(userId: string, reference: string | null, enabled = true) {
  return useQuery({
    enabled,
    queryFn: ({ signal }) => fetchDressingFormContext(userId, reference, signal),
    queryKey: dressingKeys.formContext(userId, reference),
  });
}
