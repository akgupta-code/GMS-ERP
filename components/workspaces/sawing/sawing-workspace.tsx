"use client";

import { SawingForm } from "@/components/forms/main/sawing-form";
import { useSessionUserId } from "@/components/providers/session-user-provider";
import { SawingDetailsSheet } from "@/components/sheets/sawing-details-sheet";
import { SawingTable } from "@/components/tables/sawing-table";
import { ProductionWorkspace } from "@/components/workspaces/production/production-workspace";
import { FactoryRecordWorkspace } from "@/components/workspaces/shared/factory-record-workspace";
import { useFactoryRecordEditor } from "@/hooks/use-factory-record-editor";
import { useSawingEditSource } from "@/queries/sawing/use-sawing-edit-source";

export function SawingWorkspace() {
  const userId = useSessionUserId();
  const editSource = useSawingEditSource(userId);
  const workspace = useFactoryRecordEditor("sawing", { editSource });
  return (
    <FactoryRecordWorkspace
      details={
        <SawingDetailsSheet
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
  );
}
