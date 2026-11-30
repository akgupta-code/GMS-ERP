import { useQuery } from "@tanstack/react-query";
import { fetchDressingFormContext } from "@/fetchers/dressing";
import { dressingKeys } from "@/queries/dressing/keys";

/** The dressing form's candidates, source rows and next reference, fetched when the form opens. */
export function useDressingFormContext(userId: string, reference: string | null) {
  return useQuery({
    queryFn: ({ signal }) => fetchDressingFormContext(userId, reference, signal),
    queryKey: dressingKeys.formContext(userId, reference),
  });
}
