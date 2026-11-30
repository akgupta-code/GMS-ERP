"use client";

import { SlabEditForm } from "@/components/forms/main/slab-edit-form";
import { useSessionUserId } from "@/components/providers/session-user-provider";
import { SlabDetailsSheet } from "@/components/sheets/slab-details-sheet";
import { SlabRegisterTable } from "@/components/tables/slab-register-table";
import { FactoryRecordWorkspace } from "@/components/workspaces/shared/factory-record-workspace";
import { useFactoryRecordEditor } from "@/hooks/use-factory-record-editor";
import { useSlabEditSource } from "@/queries/slabs/use-slab-edit-source";

export function SlabsWorkspace() {
  const userId = useSessionUserId();
  const editSource = useSlabEditSource(userId);
  const workspace = useFactoryRecordEditor("slabs", { editSource });
  return (
    <FactoryRecordWorkspace
      details={
        <SlabDetailsSheet onEdit={workspace.editSelectedRecord} record={workspace.selectedRecord} />
      }
      fixedTable={workspace.view === "table"}
      form={
        <SlabEditForm
          initialDraft={workspace.editingDraft}
          key={workspace.formKey}
          onCancel={workspace.cancelForm}
          onSave={workspace.saveOperation}
        />
      }
      table={
        <SlabRegisterTable
          filters={workspace.filters}
          onEdit={workspace.openEdit}
          onFiltersChange={workspace.setFilters}
          onNewBlock={workspace.openForm}
          onSelect={workspace.selectRecord}
          pendingCount={workspace.tableProps.pendingCount}
          selectedId={workspace.selectedId}
        />
      }
      workspace={workspace}
    />
  );
}
