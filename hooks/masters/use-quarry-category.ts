import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useMemo } from "react";
import {
  EMPTY_RECORDS,
  errorMessage,
  type MasterCategorySource,
  mapById,
} from "@/hooks/masters/category";
import { masterRecordToQuarryInput, quarryToMasterRecord } from "@/lib/mappers/master-quarry";
import { buildMasterRecord, type MasterData, type MasterRecord } from "@/lib/masters/master-data";
import { quarryKeys } from "@/queries/quarries/keys";
import { useDeleteQuarry } from "@/queries/quarries/use-delete-quarry";
import { useQuarries } from "@/queries/quarries/use-quarries";
import { useSaveQuarry } from "@/queries/quarries/use-save-quarry";

const openingYearPattern = /^\d{4}$/;

export interface QuarryCategory extends MasterCategorySource {
  isNumberingLocked: (record: MasterRecord) => boolean;
  usedColours: (record: MasterRecord) => string[];
}

function openingYear(values: Record<string, string>): number | null {
  const text = values.openingBlockYear.trim();
  return openingYearPattern.test(text) ? Number(text) : null;
}

export function useQuarryCategory(userId: string, enabled: boolean): QuarryCategory {
  const query = useQuarries(userId, enabled);
  const queryClient = useQueryClient();
  const saveQuarry = useSaveQuarry(userId);
  const deleteQuarry = useDeleteQuarry(userId);

  const byId = useMemo(() => mapById(query.data), [query.data]);
  // The category's reads sit under the list prefix: the list itself and the paged master table.
  // A failed save or delete refreshes both, not only the list.
  const refresh = useCallback(
    () => queryClient.invalidateQueries({ queryKey: quarryKeys.lists(userId) }),
    [queryClient, userId]
  );
  const saveQuarryAsync = saveQuarry.mutateAsync;
  const deleteQuarryAsync = deleteQuarry.mutateAsync;

  const save = useCallback(
    async (record: MasterRecord, existing: boolean, data: MasterData) => {
      const current = byId.get(record.id);
      if (existing && !current) {
        return { error: "This quarry no longer exists. Reload and try again." };
      }
      const built = buildMasterRecord(
        "quarries",
        record,
        data,
        EMPTY_RECORDS,
        (item) => byId.get(item.id)?.usage.used ?? false
      );
      if ("error" in built) {
        return { error: built.error };
      }
      try {
        const savedId = await saveQuarryAsync({
          id: existing ? record.id : null,
          values: masterRecordToQuarryInput(built.record, current),
        });
        await refresh().catch(() => undefined);
        return { record: { ...built.record, id: existing ? record.id : savedId } };
      } catch (saveError) {
        await refresh().catch(() => undefined);
        return { error: errorMessage(saveError, "Quarry could not be saved.") };
      }
    },
    [byId, refresh, saveQuarryAsync]
  );

  const remove = useCallback(
    async (record: MasterRecord): Promise<string | null> => {
      const existing = byId.get(record.id);
      if (!existing) {
        return "This quarry no longer exists. Reload and try again.";
      }
      try {
        await deleteQuarryAsync({ id: record.id, version: existing.version });
        await refresh().catch(() => undefined);
        return null;
      } catch (deleteError) {
        await refresh().catch(() => undefined);
        return errorMessage(deleteError, "Quarry could not be deleted.");
      }
    },
    [byId, deleteQuarryAsync, refresh]
  );

  const isUsed = useCallback(
    (record: MasterRecord) => byId.get(record.id)?.usage.used ?? false,
    [byId]
  );

  const isNumberingLocked = useCallback(
    (record: MasterRecord) => {
      const year = openingYear(record.values);
      // Block codes use the two-digit marking year.
      return (
        year !== null &&
        (byId
          .get(record.id)
          ?.usage.allocatedYears.some((allocated) => allocated % 100 === year % 100) ??
          false)
      );
    },
    [byId]
  );

  const usedColours = useCallback(
    (record: MasterRecord) => {
      const quarry = byId.get(record.id);
      if (!quarry) {
        return [];
      }
      const names = new Map(quarry.colours.map((colour) => [colour.id, colour.name]));
      return quarry.usage.colourIds.flatMap((id) => {
        const name = names.get(id);
        return name ? [name] : [];
      });
    },
    [byId]
  );

  const records = useMemo(() => (query.data ?? []).map(quarryToMasterRecord), [query.data]);
  const error =
    query.error === null ? null : errorMessage(query.error, "Quarries could not be loaded.");

  return useMemo(
    () => ({
      error,
      isNumberingLocked,
      isUsed,
      pending: query.isPending,
      records,
      refresh,
      remove,
      save,
      usedColours,
    }),
    [error, isNumberingLocked, isUsed, query.isPending, records, refresh, remove, save, usedColours]
  );
}
