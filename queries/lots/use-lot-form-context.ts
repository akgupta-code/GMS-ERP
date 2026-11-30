import { useQuery } from "@tanstack/react-query";
import { fetchLotFormContext } from "@/fetchers/lot-form-context";
import { lotsKeys } from "@/queries/lots/keys";

/**
 * The lot create/edit form's candidates and preview rows. It is mounted with the form, so closing
 * the form drops the read and opening another record reads again.
 */
export function useLotFormContext(userId: string, lotCode: string | null) {
  return useQuery({
    queryFn: ({ signal }) => fetchLotFormContext(userId, lotCode, signal),
    queryKey: lotsKeys.formContext(userId, lotCode),
  });
}
