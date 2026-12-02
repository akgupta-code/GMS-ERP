"use client";

import { DressingForm } from "@/components/forms/main/dressing-form";
import { DeleteRecordDialog } from "@/components/modals/delete-record-dialog";
import { useSessionUserId } from "@/components/providers/session-user-provider";
import { DressingDetailsSheet } from "@/components/sheets/dressing-details-sheet";
import { DressingTable } from "@/components/tables/dressing-table";
import { DressingOverview } from "@/components/workspaces/dressing/dressing-overview";
import { ProductionWorkspace } from "@/components/workspaces/production/production-workspace";
import { FactoryRecordWorkspace } from "@/components/workspaces/shared/factory-record-workspace";
import { useFactoryRecordEditor } from "@/hooks/use-factory-record-editor";
import { useRecordDelete } from "@/hooks/use-record-delete";
import { useDeleteDressing } from "@/queries/dressing/use-delete-dressing";
import { useDressingEditSource } from "@/queries/dressing/use-dressing-edit-source";

export function DressingWorkspace() {
  const userId = useSessionUserId();
  const editSource = useDressingEditSource(userId);
  const workspace = useFactoryRecordEditor("pieces", { editSource });
  const deleteDressing = useDeleteDressing(userId);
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
      await deleteDressing.mutateAsync({
        dressingId: target.id,
        reference: record.id,
        version: target.version,
      });
    },
  });
  return (
    <>
      <FactoryRecordWorkspace
        details={
          <DressingDetailsSheet
            onDelete={removal.request}
            onEdit={workspace.editSelectedRecord}
            record={workspace.selectedRecord}
          />
        }
        form={
          <DressingForm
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
            overview={<DressingOverview loading={workspace.isLoading} />}
            pendingCount={workspace.tableProps.pendingCount}
            section="pieces"
          >
            <DressingTable
              filters={workspace.filters}
              onDelete={removal.request}
              onEdit={workspace.openEdit}
              onFiltersChange={workspace.setFilters}
              onSelect={workspace.selectRecord}
              selectedId={workspace.selectedId}
              userId={userId}
            />
          </ProductionWorkspace>
        }
        workspace={workspace}
      />
      <DeleteRecordDialog {...removal.dialog} />
    </>
  );
}
