import { useMutation, useQueryClient } from "@tanstack/react-query";
import { deleteScrap } from "@/fetchers/scrap";
import { invalidateWrite } from "@/queries/invalidation";

interface DeleteScrapInput {
  /** The scrap number the row shows, which the server checks is still the newest. */
  number: number;
  scrapId: string;
}

export function useDeleteScrap(userId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ number, scrapId }: DeleteScrapInput) => deleteScrap(userId, scrapId, number),
    // A refusal can mean the table was stale, so the reads refresh on failure too.
    onSettled: () => invalidateWrite(queryClient, "scrapDelete", userId),
  });
}
