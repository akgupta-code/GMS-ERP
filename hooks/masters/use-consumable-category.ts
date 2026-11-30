import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useMemo } from "react";
import {
  EMPTY_RECORDS,
  errorMessage,
  type MasterCategorySource,
  mapById,
} from "@/hooks/masters/category";
import {
  consumableToMasterRecord,
  masterRecordToConsumableInput,
} from "@/lib/mappers/master-consumable";
import { buildMasterRecord, type MasterData, type MasterRecord } from "@/lib/masters/master-data";
import { consumableKeys } from "@/queries/consumables/keys";
import { useConsumables } from "@/queries/consumables/use-consumables";
import { useDeleteConsumable } from "@/queries/consumables/use-delete-consumable";
import { useSaveConsumable } from "@/queries/consumables/use-save-consumable";

export function useConsumableCategory(userId: string, enabled: boolean): MasterCategorySource {
  const query = useConsumables(userId, enabled);
  const queryClient = useQueryClient();
  const saveConsumable = useSaveConsumable(userId);
  const deleteConsumable = useDeleteConsumable(userId);

  const byId = useMemo(() => mapById(query.data), [query.data]);
  // The category's reads sit under the list prefix: the list itself and the paged master table.
  // A failed save or delete refreshes both, not only the list.
  const refresh = useCallback(
    () => queryClient.invalidateQueries({ queryKey: consumableKeys.lists(userId) }),
    [queryClient, userId]
  );
  const saveAsync = saveConsumable.mutateAsync;
  const deleteAsync = deleteConsumable.mutateAsync;

  // A consumable referenced by any processing entry line is in use: its name, type and unit
  // are locked, it cannot be deleted, and its rate stays editable.
  const isUsed = useCallback(
    (record: MasterRecord) => byId.get(record.id)?.usage.used ?? false,
    [byId]
  );

  const save = useCallback(
    async (record: MasterRecord, existing: boolean, data: MasterData) => {
      const current = byId.get(record.id);
      if (existing && !current) {
        return { error: "This consumable no longer exists. Reload and try again." };
      }
      const built = buildMasterRecord("stock", record, data, EMPTY_RECORDS, isUsed);
      if ("error" in built) {
        return { error: built.error };
      }
      try {
        const savedId = await saveAsync({
          id: existing ? record.id : null,
          values: masterRecordToConsumableInput(built.record, current),
        });
        await refresh().catch(() => undefined);
        return { record: { ...built.record, id: existing ? record.id : savedId } };
      } catch (saveError) {
        await refresh().catch(() => undefined);
        return { error: errorMessage(saveError, "Consumable could not be saved.") };
      }
    },
    [byId, isUsed, refresh, saveAsync]
  );

  const remove = useCallback(
    async (record: MasterRecord): Promise<string | null> => {
      const existing = byId.get(record.id);
      if (!existing) {
        return "This consumable no longer exists. Reload and try again.";
      }
      try {
        await deleteAsync({ id: record.id, version: existing.version });
        await refresh().catch(() => undefined);
        return null;
      } catch (deleteError) {
        await refresh().catch(() => undefined);
        return errorMessage(deleteError, "Consumable could not be deleted.");
      }
    },
    [byId, deleteAsync, refresh]
  );

  const records = useMemo(() => (query.data ?? []).map(consumableToMasterRecord), [query.data]);
  const error =
    query.error === null ? null : errorMessage(query.error, "Consumables could not be loaded.");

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
