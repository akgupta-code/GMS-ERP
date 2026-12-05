"use client";

import { DeleteRecordDialog } from "@/components/modals/delete-record-dialog";
import { useSessionUserId } from "@/components/providers/session-user-provider";
import { SawingDetailsSheet } from "@/components/sheets/sawing-details-sheet";
import { SawingTable } from "@/components/tables/sawing-table";
import { ProductionWorkspace } from "@/components/workspaces/production/production-workspace";
import { FactoryRecordWorkspace } from "@/components/workspaces/shared/factory-record-workspace";
import { SAWING_PATH } from "@/constants/erp-navigation";
import { useFactoryListRoutes } from "@/hooks/use-factory-list-routes";
import { useRecordDelete } from "@/hooks/use-record-delete";
import { useDeleteSawing } from "@/queries/sawing/use-delete-sawing";

export function SawingWorkspace() {
  const userId = useSessionUserId();
  const { editSelectedRecord, openEdit, openForm, workspace } = useFactoryListRoutes(
    "sawing",
    SAWING_PATH
  );
  const deleteSawing = useDeleteSawing(userId);
  const { setDetailsOpen, setSelectedId } = workspace;
  const removal = useRecordDelete({
    onDeleted: () => {
      setDetailsOpen(false);
      setSelectedId(null);
    },
    remove: async (record) => {
      const target = record.rowData?.target;
      if (!target) {
        throw new Error("This record cannot be deleted from here.");
      }
      await deleteSawing.mutateAsync({
        reference: record.id,
        sawingId: target.id,
        version: target.version,
      });
    },
  });
  return (
    <>
      <FactoryRecordWorkspace
        details={
          <SawingDetailsSheet
            onDelete={removal.request}
            onEdit={editSelectedRecord}
            record={workspace.selectedRecord}
          />
        }
        table={
          <ProductionWorkspace
            loading={workspace.isLoading}
            onNewBlock={openForm}
            pendingCount={workspace.tableProps.pendingCount}
            section="sawing"
          >
            <SawingTable
              embedded
              filters={workspace.filters}
              onDelete={removal.request}
              onEdit={openEdit}
              onFiltersChange={workspace.setFilters}
              onNewBlock={openForm}
              onSelect={workspace.selectRecord}
              pendingCount={workspace.tableProps.pendingCount}
              selectedId={workspace.selectedId}
            />
          </ProductionWorkspace>
        }
        workspace={workspace}
      />
      <DeleteRecordDialog {...removal.dialog} />
    </>
  );
}
