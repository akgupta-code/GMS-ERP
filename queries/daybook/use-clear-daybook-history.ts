import { useMutation, useQueryClient } from "@tanstack/react-query";
import { clearDaybookHistory } from "@/fetchers/daybook";
import { invalidateWrite } from "@/queries/invalidation";

export function useClearDaybookHistory(userId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => clearDaybookHistory(userId),
    onSuccess: () => invalidateWrite(queryClient, "daybookClearHistory", userId),
  });
}
