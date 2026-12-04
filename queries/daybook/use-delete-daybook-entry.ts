import { useMutation, useQueryClient } from "@tanstack/react-query";
import { deleteDaybookEntry } from "@/fetchers/daybook";
import { daybookKeys } from "@/queries/daybook/keys";
import { invalidateWrite } from "@/queries/invalidation";

interface DeleteDaybookEntryInput {
  entryId: string;
  version: number;
}

export function useDeleteDaybookEntry(userId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ entryId, version }: DeleteDaybookEntryInput) =>
      deleteDaybookEntry(userId, entryId, version),
    onSuccess: (_data, { entryId }) =>
      invalidateWrite(queryClient, "daybookDelete", userId, daybookKeys.detail(userId, entryId)),
  });
}
