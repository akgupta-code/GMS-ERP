import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useMemo } from "react";
import {
  EMPTY_RECORDS,
  errorMessage,
  type MasterCategorySource,
  mapById,
} from "@/hooks/masters/category";
import {
  masterRecordToProcessingLineInput,
  processingLineToMasterRecord,
} from "@/lib/mappers/master-processing-line";
import { buildMasterRecord, type MasterData, type MasterRecord } from "@/lib/masters/master-data";
import { processingLineKeys } from "@/queries/processing-lines/keys";
import { useDeleteProcessingLine } from "@/queries/processing-lines/use-delete-processing-line";
import { useProcessingLines } from "@/queries/processing-lines/use-processing-lines";
import { useSaveProcessingLine } from "@/queries/processing-lines/use-save-processing-line";

export function useProcessingLineCategory(userId: string, enabled: boolean): MasterCategorySource {
  const query = useProcessingLines(userId, enabled);
  const queryClient = useQueryClient();
  const saveLine = useSaveProcessingLine(userId);
  const deleteLine = useDeleteProcessingLine(userId);

  const byId = useMemo(() => mapById(query.data), [query.data]);
  // The category's reads sit under the list prefix: the list itself and the paged master table.
  // A failed save or delete refreshes both, not only the list.
  const refresh = useCallback(
    () => queryClient.invalidateQueries({ queryKey: processingLineKeys.lists(userId) }),
    [queryClient, userId]
  );
  const saveAsync = saveLine.mutateAsync;
  const deleteAsync = deleteLine.mutateAsync;

  // A line referenced by any processing entry is in use: its name is locked and it cannot be
  // deleted.
  const isUsed = useCallback(
    (record: MasterRecord) => byId.get(record.id)?.usage.used ?? false,
    [byId]
  );

  const save = useCallback(
    async (record: MasterRecord, existing: boolean, data: MasterData) => {
      const current = byId.get(record.id);
      if (existing && !current) {
        return { error: "This processing line no longer exists. Reload and try again." };
      }
      const built = buildMasterRecord("processing", record, data, EMPTY_RECORDS, isUsed);
      if ("error" in built) {
        return { error: built.error };
      }
      try {
        const savedId = await saveAsync({
          id: existing ? record.id : null,
          values: masterRecordToProcessingLineInput(built.record, current),
        });
        await refresh().catch(() => undefined);
        return { record: { ...built.record, id: existing ? record.id : savedId } };
      } catch (saveError) {
        await refresh().catch(() => undefined);
        return { error: errorMessage(saveError, "Processing line could not be saved.") };
      }
    },
    [byId, isUsed, refresh, saveAsync]
  );

  const remove = useCallback(
    async (record: MasterRecord): Promise<string | null> => {
      const existing = byId.get(record.id);
      if (!existing) {
        return "This processing line no longer exists. Reload and try again.";
      }
      try {
        await deleteAsync({ id: record.id, version: existing.version });
        await refresh().catch(() => undefined);
        return null;
      } catch (deleteError) {
        await refresh().catch(() => undefined);
        return errorMessage(deleteError, "Processing line could not be deleted.");
      }
    },
    [byId, deleteAsync, refresh]
  );

  const records = useMemo(() => (query.data ?? []).map(processingLineToMasterRecord), [query.data]);
  const error =
    query.error === null
      ? null
      : errorMessage(query.error, "Processing lines could not be loaded.");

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
