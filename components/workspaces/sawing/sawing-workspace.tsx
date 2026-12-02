"use client";

import { SawingForm } from "@/components/forms/main/sawing-form";
import { DeleteRecordDialog } from "@/components/modals/delete-record-dialog";
import { useSessionUserId } from "@/components/providers/session-user-provider";
import { SawingDetailsSheet } from "@/components/sheets/sawing-details-sheet";
import { SawingTable } from "@/components/tables/sawing-table";
import { ProductionWorkspace } from "@/components/workspaces/production/production-workspace";
import { FactoryRecordWorkspace } from "@/components/workspaces/shared/factory-record-workspace";
import { useFactoryRecordEditor } from "@/hooks/use-factory-record-editor";
import { useRecordDelete } from "@/hooks/use-record-delete";
import { useDeleteSawing } from "@/queries/sawing/use-delete-sawing";
import { useSawingEditSource } from "@/queries/sawing/use-sawing-edit-source";

export function SawingWorkspace() {
  const userId = useSessionUserId();
  const editSource = useSawingEditSource(userId);
  const workspace = useFactoryRecordEditor("sawing", { editSource });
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
            onEdit={workspace.editSelectedRecord}
            record={workspace.selectedRecord}
          />
        }
        form={
          <SawingForm
            initialDraft={workspace.editingDraft}
            key={workspace.formKey}
            onCancel={workspace.cancelForm}
            onSave={workspace.saveOperation}
          />
        }
        table={
          <ProductionWorkspace
            loading={workspace.isLoading}
            onNewBlock={workspace.openForm}
            pendingCount={workspace.tableProps.pendingCount}
            section="sawing"
          >
            <SawingTable
              embedded
              filters={workspace.filters}
              onDelete={removal.request}
              onEdit={workspace.openEdit}
              onFiltersChange={workspace.setFilters}
              onNewBlock={workspace.openForm}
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
