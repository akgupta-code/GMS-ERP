import { useQuery } from "@tanstack/react-query";
import { fetchReceivingFormContext } from "@/fetchers/receipts";
import { receivingFormKeys } from "@/queries/receipts/keys";

/**
 * The receiving form's candidate blocks and next `RCV-n`. `selected` is the receipt's own
 * selection, which stays listed even after receiving moved it on. The edit read that carries the
 * receipt itself is `fetchReceivingFormContext` with a receipt code, answered for the editor.
 * `enabled` is false while an edit has no draft yet, so the create read does not start for it.
 */
export function useReceivingFormContext(
  userId: string,
  selected: readonly string[],
  enabled = true
) {
  return useQuery({
    enabled,
    queryFn: ({ signal }) => fetchReceivingFormContext(userId, selected, null, signal),
    queryKey: receivingFormKeys.read(userId, selected, null),
  });
}
