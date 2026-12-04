import { useMutation, useQueryClient } from "@tanstack/react-query";
import { reopenDaybookEntry } from "@/fetchers/daybook";
import { invalidateWrite } from "@/queries/invalidation";

interface ReopenDaybookEntryInput {
  entryId: string;
  version: number;
}

export function useReopenDaybookEntry(userId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ entryId, version }: ReopenDaybookEntryInput) =>
      reopenDaybookEntry(userId, entryId, version),
    onSuccess: () => invalidateWrite(queryClient, "daybookReopen", userId),
  });
}
