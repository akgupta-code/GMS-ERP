import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useMemo } from "react";
import {
  EMPTY_RECORDS,
  errorMessage,
  type MasterCategorySource,
  mapById,
} from "@/hooks/masters/category";
import {
  masterRecordToTransportRateInput,
  transportRateToMasterRecord,
} from "@/lib/mappers/master-transport-rate";
import { buildMasterRecord, type MasterData, type MasterRecord } from "@/lib/masters/master-data";
import { transportRateKeys } from "@/queries/transport-rates/keys";
import { useDeleteTransportRate } from "@/queries/transport-rates/use-delete-transport-rate";
import { useSaveTransportRate } from "@/queries/transport-rates/use-save-transport-rate";
import { useTransportRates } from "@/queries/transport-rates/use-transport-rates";

/**
 * Transport rates read carriers and quarries for their labels and "in use" state, so each
 * change refreshes those lists through `refreshParents`.
 */
export function useTransportRateCategory(
  userId: string,
  enabled: boolean,
  refreshParents: () => Promise<unknown>
): MasterCategorySource {
  const query = useTransportRates(userId, enabled);
  const queryClient = useQueryClient();
  const saveTransportRate = useSaveTransportRate(userId);
  const deleteTransportRate = useDeleteTransportRate(userId);

  const byId = useMemo(() => mapById(query.data), [query.data]);
  const saveTransportRateAsync = saveTransportRate.mutateAsync;
  const deleteTransportRateAsync = deleteTransportRate.mutateAsync;

  // The rates sit under the list prefix (the list and the paged table); carrier and quarry names
  // and their usage flags come from the parent lists, so `refreshParents` still runs with them.
  const refresh = useCallback(async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: transportRateKeys.lists(userId) }),
      refreshParents(),
    ]);
  }, [queryClient, refreshParents, userId]);

  const save = useCallback(
    async (record: MasterRecord, existing: boolean, data: MasterData) => {
      const current = byId.get(record.id);
      if (existing && !current) {
        return { error: "This transport rate no longer exists. Reload and try again." };
      }
      const built = buildMasterRecord(
        "transport",
        record,
        data,
        EMPTY_RECORDS,
        (item) => byId.get(item.id)?.usage.used ?? false
      );
      if ("error" in built) {
        return { error: built.error };
      }
      try {
        const savedId = await saveTransportRateAsync({
          id: existing ? record.id : null,
          values: masterRecordToTransportRateInput(built.record, current),
        });
        await refresh();
        return { record: { ...built.record, id: existing ? record.id : savedId } };
      } catch (saveError) {
        await refresh();
        return { error: errorMessage(saveError, "Transport rate could not be saved.") };
      }
    },
    [byId, refresh, saveTransportRateAsync]
  );

  const remove = useCallback(
    async (record: MasterRecord): Promise<string | null> => {
      const existing = byId.get(record.id);
      if (!existing) {
        return "This transport rate no longer exists. Reload and try again.";
      }
      try {
        await deleteTransportRateAsync({ id: record.id, version: existing.version });
        await refresh();
        return null;
      } catch (deleteError) {
        await refresh();
        return errorMessage(deleteError, "Transport rate could not be deleted.");
      }
    },
    [byId, deleteTransportRateAsync, refresh]
  );

  const isUsed = useCallback(
    (record: MasterRecord) => byId.get(record.id)?.usage.used ?? false,
    [byId]
  );

  const records = useMemo(() => (query.data ?? []).map(transportRateToMasterRecord), [query.data]);
  const error =
    query.error === null ? null : errorMessage(query.error, "Transport rates could not be loaded.");

  return useMemo(
    () => ({
      error,
      isUsed,
      pending: query.isPending,
      records,
      refresh,
      remove,
      save,
    }),
    [error, isUsed, query.isPending, records, refresh, remove, save]
  );
}
