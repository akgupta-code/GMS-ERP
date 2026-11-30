"use client";

import { ReceivingForm } from "@/components/forms/main/receiving-form";
import { useSessionUserId } from "@/components/providers/session-user-provider";
import { ReceivingDetailsSheet } from "@/components/sheets/receiving-details-sheet";
import { ReceivingTable } from "@/components/tables/receiving-table";
import { FactoryRecordWorkspace } from "@/components/workspaces/shared/factory-record-workspace";
import { useFactoryRecordEditor } from "@/hooks/use-factory-record-editor";
import { useReceivingEditSource } from "@/hooks/use-purchase-receiving-edit-source";

export function ReceivingWorkspace() {
  const userId = useSessionUserId();
  const editSource = useReceivingEditSource(userId);
  const workspace = useFactoryRecordEditor("receiving", { editSource });
  return (
    <FactoryRecordWorkspace
      details={
        <ReceivingDetailsSheet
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
          onEdit={workspace.openEdit}
          onNewBlock={workspace.openForm}
          userId={userId}
        />
      }
      workspace={workspace}
    />
  );
}
