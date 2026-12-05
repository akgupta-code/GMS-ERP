import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createTransportRate, updateTransportRate } from "@/fetchers/transport-rates";
import { invalidateWrite } from "@/queries/invalidation";
import type { MasterSavedRow } from "@/types/master-data";
import type { TransportRateEditInput, TransportRateInput } from "@/types/transport-rate";

/** A new rate carries its charge; an edit carries the pair only. */
type SaveTransportRateInput =
  | { id: null; values: TransportRateInput }
  | { id: string; values: TransportRateEditInput };

/** A create returns its id; an edit returns the id and the version the row moved to. */
export function useSaveTransportRate(userId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: SaveTransportRateInput): Promise<MasterSavedRow> =>
      input.id === null
        ? createTransportRate(userId, input.values).then((id) => ({ id, version: null }))
        : updateTransportRate(userId, input.id, input.values),
    onSuccess: () => invalidateWrite(queryClient, "transportRate", userId),
  });
}
