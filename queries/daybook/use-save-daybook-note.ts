import { useMutation, useQueryClient } from "@tanstack/react-query";
import { saveDaybookNote } from "@/fetchers/daybook";
import type { DaybookNoteInput } from "@/lib/validations/daybook";
import { invalidateWrite } from "@/queries/invalidation";

interface SaveDaybookNoteInput {
  entryId: string;
  input: DaybookNoteInput;
}

export function useSaveDaybookNote(userId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ entryId, input }: SaveDaybookNoteInput) =>
      saveDaybookNote(userId, entryId, input),
    onSuccess: () => invalidateWrite(queryClient, "daybookNote", userId),
  });
}
