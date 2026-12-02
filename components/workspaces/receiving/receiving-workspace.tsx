"use client";

import { ReceivingForm } from "@/components/forms/main/receiving-form";
import { DeleteRecordDialog } from "@/components/modals/delete-record-dialog";
import { useSessionUserId } from "@/components/providers/session-user-provider";
import { ReceivingDetailsSheet } from "@/components/sheets/receiving-details-sheet";
import { ReceivingTable } from "@/components/tables/receiving-table";
import { FactoryRecordWorkspace } from "@/components/workspaces/shared/factory-record-workspace";
import { useFactoryRecordEditor } from "@/hooks/use-factory-record-editor";
import { useReceivingEditSource } from "@/hooks/use-purchase-receiving-edit-source";
import { useRecordDelete } from "@/hooks/use-record-delete";
import { useDeleteReceipt } from "@/queries/receipts/use-delete-receipt";

export function ReceivingWorkspace() {
  const userId = useSessionUserId();
  const editSource = useReceivingEditSource(userId);
  const workspace = useFactoryRecordEditor("receiving", { editSource });
  const deleteReceipt = useDeleteReceipt(userId);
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
      await deleteReceipt.mutateAsync({
        receiptId: target.id,
        reference: record.id,
        version: target.version,
      });
    },
  });
  return (
    <>
      <FactoryRecordWorkspace
        details={
          <ReceivingDetailsSheet
            onDelete={removal.request}
            onEdit={workspace.editSelectedRecord}
            record={workspace.selectedRecord}
          />
        }
        fixedTable={workspace.view === "table"}
        form={
          <ReceivingForm
            initialDraft={workspace.editingDraft}
            key={workspace.formKey}
            onCancel={workspace.cancelForm}
            onSave={workspace.saveOperation}
          />
        }
        table={
          <ReceivingTable
            {...workspace.tableProps}
            onDelete={removal.request}
            onEdit={workspace.openEdit}
            onNewBlock={workspace.openForm}
            userId={userId}
          />
        }
        workspace={workspace}
      />
      <DeleteRecordDialog {...removal.dialog} />
    </>
  );
}
