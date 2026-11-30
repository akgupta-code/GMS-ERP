import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useMemo } from "react";
import {
  EMPTY_RECORDS,
  errorMessage,
  type MasterCategorySource,
  mapById,
} from "@/hooks/masters/category";
import { customerToMasterRecord, masterRecordToCustomerInput } from "@/lib/mappers/master-customer";
import { buildMasterRecord, type MasterData, type MasterRecord } from "@/lib/masters/master-data";
import { customerKeys } from "@/queries/customers/keys";
import { useCustomers } from "@/queries/customers/use-customers";
import { useDeleteCustomer } from "@/queries/customers/use-delete-customer";
import { useSaveCustomer } from "@/queries/customers/use-save-customer";

export function useCustomerCategory(userId: string, enabled: boolean): MasterCategorySource {
  const query = useCustomers(userId, enabled);
  const queryClient = useQueryClient();
  const saveCustomer = useSaveCustomer(userId);
  const deleteCustomer = useDeleteCustomer(userId);

  const byId = useMemo(() => mapById(query.data), [query.data]);
  // The category's reads sit under the list prefix: the list itself and the paged master table.
  // A failed save or delete refreshes both, not only the list.
  const refresh = useCallback(
    () => queryClient.invalidateQueries({ queryKey: customerKeys.lists(userId) }),
    [queryClient, userId]
  );
  const saveAsync = saveCustomer.mutateAsync;
  const deleteAsync = deleteCustomer.mutateAsync;

  const save = useCallback(
    async (record: MasterRecord, existing: boolean, data: MasterData) => {
      const current = byId.get(record.id);
      if (existing && !current) {
        return { error: "This customer no longer exists. Reload and try again." };
      }
      const built = buildMasterRecord(
        "customers",
        record,
        data,
        EMPTY_RECORDS,
        (item) => byId.get(item.id)?.usage.used ?? false
      );
      if ("error" in built) {
        return { error: built.error };
      }
      try {
        const savedId = await saveAsync({
          id: existing ? record.id : null,
          values: masterRecordToCustomerInput(built.record, current),
        });
        await refresh().catch(() => undefined);
        return { record: { ...built.record, id: existing ? record.id : savedId } };
      } catch (saveError) {
        await refresh().catch(() => undefined);
        return { error: errorMessage(saveError, "Customer could not be saved.") };
      }
    },
    [byId, refresh, saveAsync]
  );

  const remove = useCallback(
    async (record: MasterRecord): Promise<string | null> => {
      const existing = byId.get(record.id);
      if (!existing) {
        return "This customer no longer exists. Reload and try again.";
      }
      try {
        await deleteAsync({ id: record.id, version: existing.version });
        await refresh().catch(() => undefined);
        return null;
      } catch (deleteError) {
        await refresh().catch(() => undefined);
        return errorMessage(deleteError, "Customer could not be deleted.");
      }
    },
    [byId, deleteAsync, refresh]
  );

  // A customer named by any booking is in use: its name is locked and it cannot be deleted.
  const isUsed = useCallback(
    (record: MasterRecord) => byId.get(record.id)?.usage.used ?? false,
    [byId]
  );

  const records = useMemo(() => (query.data ?? []).map(customerToMasterRecord), [query.data]);
  const error =
    query.error === null ? null : errorMessage(query.error, "Customers could not be loaded.");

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
