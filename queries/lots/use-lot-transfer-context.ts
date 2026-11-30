import { useQuery } from "@tanstack/react-query";
import { fetchLotTransferContext } from "@/fetchers/lot-form-context";
import { lotsKeys } from "@/queries/lots/keys";

/** The move-slabs dialog's movable slabs and destinations, read when the dialog opens. */
export function useLotTransferContext(userId: string, lotCode: string) {
  return useQuery({
    queryFn: ({ signal }) => fetchLotTransferContext(userId, lotCode, signal),
    queryKey: lotsKeys.transferContext(userId, lotCode),
  });
}
