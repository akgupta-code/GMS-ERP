import { useMutation, useQueryClient } from "@tanstack/react-query";
import { recordDaybookView } from "@/fetchers/daybook";
import { invalidateWrite } from "@/queries/invalidation";

/** Records this administrator's view. It moves the changed-after-view flags, so the open reads refresh. */
export function useRecordDaybookView(userId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (entryId: string) => recordDaybookView(userId, entryId),
    onSuccess: () => invalidateWrite(queryClient, "daybookView", userId),
  });
}
