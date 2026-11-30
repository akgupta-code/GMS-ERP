import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useMemo } from "react";
import {
  EMPTY_RECORDS,
  errorMessage,
  type MasterCategorySource,
  mapById,
} from "@/hooks/masters/category";
import { carrierToMasterRecord, masterRecordToCarrierInput } from "@/lib/mappers/master-carrier";
import { buildMasterRecord, type MasterData, type MasterRecord } from "@/lib/masters/master-data";
import { carrierKeys } from "@/queries/carriers/keys";
import { useCarriers } from "@/queries/carriers/use-carriers";
import { useDeleteCarrier } from "@/queries/carriers/use-delete-carrier";
import { useSaveCarrier } from "@/queries/carriers/use-save-carrier";

export function useCarrierCategory(userId: string, enabled: boolean): MasterCategorySource {
  const query = useCarriers(userId, enabled);
  const queryClient = useQueryClient();
  const saveCarrier = useSaveCarrier(userId);
  const deleteCarrier = useDeleteCarrier(userId);

  const byId = useMemo(() => mapById(query.data), [query.data]);
  // The category's reads sit under the list prefix: the list itself and the paged master table.
  // Invalidate the prefix so a failed save or delete (stale version, a row removed elsewhere)
  // also drops the table back to the server's rows, not only the list; the promise resolves once
  // the active list read is fresh, which is what the callers wait for.
  const refresh = useCallback(
    () => queryClient.invalidateQueries({ queryKey: carrierKeys.lists(userId) }),
    [queryClient, userId]
  );
  const saveCarrierAsync = saveCarrier.mutateAsync;
  const deleteCarrierAsync = deleteCarrier.mutateAsync;

  const save = useCallback(
    async (record: MasterRecord, existing: boolean, data: MasterData) => {
      const current = byId.get(record.id);
      if (existing && !current) {
        return { error: "This carrier no longer exists. Reload and try again." };
      }
      const built = buildMasterRecord(
        "carriers",
        record,
        data,
        EMPTY_RECORDS,
        (item) => byId.get(item.id)?.usage.used ?? false
      );
      if ("error" in built) {
        return { error: built.error };
      }
      try {
        const savedId = await saveCarrierAsync({
          id: existing ? record.id : null,
          values: masterRecordToCarrierInput(built.record, current),
        });
        await refresh().catch(() => undefined);
        return { record: { ...built.record, id: existing ? record.id : savedId } };
      } catch (saveError) {
        await refresh().catch(() => undefined);
        return { error: errorMessage(saveError, "Carrier could not be saved.") };
      }
    },
    [byId, refresh, saveCarrierAsync]
  );

  const remove = useCallback(
    async (record: MasterRecord): Promise<string | null> => {
      const existing = byId.get(record.id);
      if (!existing) {
        return "This carrier no longer exists. Reload and try again.";
      }
      try {
        await deleteCarrierAsync({ id: record.id, version: existing.version });
        await refresh().catch(() => undefined);
        return null;
      } catch (deleteError) {
        await refresh().catch(() => undefined);
        return errorMessage(deleteError, "Carrier could not be deleted.");
      }
    },
    [byId, deleteCarrierAsync, refresh]
  );

  const isUsed = useCallback(
    (record: MasterRecord) => byId.get(record.id)?.usage.used ?? false,
    [byId]
  );

  const records = useMemo(() => (query.data ?? []).map(carrierToMasterRecord), [query.data]);
  const error =
    query.error === null ? null : errorMessage(query.error, "Carriers could not be loaded.");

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
