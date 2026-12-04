import { useMutation, useQueryClient } from "@tanstack/react-query";
import { markDaybookDone } from "@/fetchers/daybook";
import type { DaybookDoneInput } from "@/lib/validations/daybook";
import { invalidateWrite } from "@/queries/invalidation";

interface MarkDaybookDoneInput {
  entryId: string;
  input: DaybookDoneInput;
}

/**
 * Marks an entry done. A `CHANGED_AFTER_VIEW` refusal (409) means the entry changed after this
 * administrator's last view: show the changes, then send the current content revision again.
 */
export function useMarkDaybookDone(userId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ entryId, input }: MarkDaybookDoneInput) =>
      markDaybookDone(userId, entryId, input),
    onSuccess: () => invalidateWrite(queryClient, "daybookDone", userId),
  });
}
