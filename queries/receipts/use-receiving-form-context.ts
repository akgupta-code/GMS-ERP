import { useQuery } from "@tanstack/react-query";
import { fetchReceivingFormContext } from "@/fetchers/receipts";
import { receivingFormKeys } from "@/queries/receipts/keys";

/**
 * The receiving form's candidate blocks and next `RCV-n`. `selected` is the receipt's own
 * selection, which stays listed even after receiving moved it on. The edit read that carries the
 * receipt itself is `fetchReceivingFormContext` with a receipt code, answered for the editor.
 */
export function useReceivingFormContext(userId: string, selected: readonly string[]) {
  return useQuery({
    queryFn: ({ signal }) => fetchReceivingFormContext(userId, selected, null, signal),
    queryKey: receivingFormKeys.read(userId, selected, null),
  });
}
