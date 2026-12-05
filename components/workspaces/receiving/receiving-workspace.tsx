"use client";

import { DeleteRecordDialog } from "@/components/modals/delete-record-dialog";
import { useSessionUserId } from "@/components/providers/session-user-provider";
import { ReceivingDetailsSheet } from "@/components/sheets/receiving-details-sheet";
import { ReceivingTable } from "@/components/tables/receiving-table";
import { FactoryRecordWorkspace } from "@/components/workspaces/shared/factory-record-workspace";
import { BLOCKS_RECEIVED_PATH } from "@/constants/erp-navigation";
import { useFactoryListRoutes } from "@/hooks/use-factory-list-routes";
import { useRecordDelete } from "@/hooks/use-record-delete";
import { useDeleteReceipt } from "@/queries/receipts/use-delete-receipt";

export function ReceivingWorkspace() {
  const userId = useSessionUserId();
  const { editSelectedRecord, openEdit, openForm, workspace } = useFactoryListRoutes(
    "receiving",
    BLOCKS_RECEIVED_PATH
  );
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
            onEdit={editSelectedRecord}
            record={workspace.selectedRecord}
          />
        }
        fixedTable={workspace.view === "table"}
        table={
          <ReceivingTable
            {...workspace.tableProps}
            onDelete={removal.request}
            onEdit={openEdit}
            onNewBlock={openForm}
            userId={userId}
          />
        }
        workspace={workspace}
      />
      <DeleteRecordDialog {...removal.dialog} />
    </>
  );
}
