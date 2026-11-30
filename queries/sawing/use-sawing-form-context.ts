import { useQuery } from "@tanstack/react-query";
import { fetchSawingFormContext } from "@/fetchers/sawing";
import { sawingKeys } from "@/queries/sawing/keys";

/** The sawing form's candidates, source rows and next reference, fetched when the form opens. */
export function useSawingFormContext(userId: string, reference: string | null) {
  return useQuery({
    queryFn: ({ signal }) => fetchSawingFormContext(userId, reference, signal),
    queryKey: sawingKeys.formContext(userId, reference),
  });
}
