import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useMemo } from "react";
import {
  EMPTY_RECORDS,
  errorMessage,
  type MasterCategorySource,
  mapById,
} from "@/hooks/masters/category";
import {
  dressingMachineToMasterRecord,
  masterRecordToDressingMachineInput,
} from "@/lib/mappers/master-dressing-machine";
import { buildMasterRecord, type MasterData, type MasterRecord } from "@/lib/masters/master-data";
import { dressingMachineKeys } from "@/queries/dressing-machines/keys";
import { useDeleteDressingMachine } from "@/queries/dressing-machines/use-delete-dressing-machine";
import { useDressingMachines } from "@/queries/dressing-machines/use-dressing-machines";
import { useSaveDressingMachine } from "@/queries/dressing-machines/use-save-dressing-machine";

export function useDressingCategory(userId: string, enabled: boolean): MasterCategorySource {
  const query = useDressingMachines(userId, enabled);
  const queryClient = useQueryClient();
  const saveMachine = useSaveDressingMachine(userId);
  const deleteMachine = useDeleteDressingMachine(userId);

  const byId = useMemo(() => mapById(query.data), [query.data]);
  // The category's reads sit under the list prefix: the list itself and the paged master table.
  // A failed save or delete refreshes both, not only the list.
  const refresh = useCallback(
    () => queryClient.invalidateQueries({ queryKey: dressingMachineKeys.lists(userId) }),
    [queryClient, userId]
  );
  const saveAsync = saveMachine.mutateAsync;
  const deleteAsync = deleteMachine.mutateAsync;

  // A machine with any dressing cut is in use: its name is locked and it cannot be deleted.
  const isUsed = useCallback(
    (record: MasterRecord) => byId.get(record.id)?.usage.used ?? false,
    [byId]
  );

  const save = useCallback(
    async (record: MasterRecord, existing: boolean, data: MasterData) => {
      const current = byId.get(record.id);
      if (existing && !current) {
        return { error: "This dressing machine no longer exists. Reload and try again." };
      }
      const built = buildMasterRecord("dressing", record, data, EMPTY_RECORDS, isUsed);
      if ("error" in built) {
        return { error: built.error };
      }
      try {
        const savedId = await saveAsync({
          id: existing ? record.id : null,
          values: masterRecordToDressingMachineInput(built.record, current),
        });
        await refresh().catch(() => undefined);
        return { record: { ...built.record, id: existing ? record.id : savedId } };
      } catch (saveError) {
        await refresh().catch(() => undefined);
        return { error: errorMessage(saveError, "Dressing machine could not be saved.") };
      }
    },
    [byId, isUsed, refresh, saveAsync]
  );

  const remove = useCallback(
    async (record: MasterRecord): Promise<string | null> => {
      const existing = byId.get(record.id);
      if (!existing) {
        return "This dressing machine no longer exists. Reload and try again.";
      }
      try {
        await deleteAsync({ id: record.id, version: existing.version });
        await refresh().catch(() => undefined);
        return null;
      } catch (deleteError) {
        await refresh().catch(() => undefined);
        return errorMessage(deleteError, "Dressing machine could not be deleted.");
      }
    },
    [byId, deleteAsync, refresh]
  );

  const records = useMemo(
    () => (query.data ?? []).map(dressingMachineToMasterRecord),
    [query.data]
  );
  const error =
    query.error === null
      ? null
      : errorMessage(query.error, "Dressing machines could not be loaded.");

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
