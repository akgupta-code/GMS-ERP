import { useQuery } from "@tanstack/react-query";
import { fetchSlabFormContext } from "@/fetchers/slabs";
import { slabKeys } from "@/queries/slabs/keys";

/** The slab edit form's source job and piece, fetched when the form opens. */
export function useSlabFormContext(userId: string, reference: string | null) {
  return useQuery({
    enabled: reference !== null,
    queryFn: ({ signal }) => fetchSlabFormContext(userId, reference ?? "", signal),
    queryKey: slabKeys.formContext(userId, reference ?? ""),
  });
}
