import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createDaybookEntry } from "@/fetchers/daybook";
import type { DaybookCreateInput } from "@/lib/validations/daybook";
import { invalidateWrite } from "@/queries/invalidation";

export function useCreateDaybookEntry(userId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: DaybookCreateInput) => createDaybookEntry(userId, input),
    onSuccess: () => invalidateWrite(queryClient, "daybookCreate", userId),
  });
}
