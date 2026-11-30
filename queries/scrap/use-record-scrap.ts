import { useMutation, useQueryClient } from "@tanstack/react-query";
import { recordScrap } from "@/fetchers/scrap";
import type { ScrapRecordInput } from "@/lib/validations/scrap-input";
import { invalidateWrite } from "@/queries/invalidation";

export function useRecordScrap(userId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: ScrapRecordInput) => recordScrap(userId, input),
    onSuccess: () => invalidateWrite(queryClient, "scrap", userId),
  });
}
