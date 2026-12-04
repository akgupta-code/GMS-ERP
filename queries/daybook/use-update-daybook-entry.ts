import { useMutation, useQueryClient } from "@tanstack/react-query";
import { updateDaybookEntry } from "@/fetchers/daybook";
import type { DaybookUpdateInput } from "@/lib/validations/daybook";
import { invalidateWrite } from "@/queries/invalidation";

interface UpdateDaybookEntryInput {
  entryId: string;
  input: DaybookUpdateInput;
}

export function useUpdateDaybookEntry(userId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ entryId, input }: UpdateDaybookEntryInput) =>
      updateDaybookEntry(userId, entryId, input),
    onSuccess: () => invalidateWrite(queryClient, "daybookEdit", userId),
  });
}
