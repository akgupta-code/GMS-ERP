"use client";

import { SlabDetailsSheet } from "@/components/sheets/slab-details-sheet";
import { SlabRegisterTable } from "@/components/tables/slab-register-table";
import { FactoryRecordWorkspace } from "@/components/workspaces/shared/factory-record-workspace";
import { SLABS_PATH } from "@/constants/erp-navigation";
import { useFactoryListRoutes } from "@/hooks/use-factory-list-routes";

export function SlabsWorkspace() {
  const { editSelectedRecord, openEdit, openForm, workspace } = useFactoryListRoutes(
    "slabs",
    SLABS_PATH
  );
  return (
    <FactoryRecordWorkspace
      details={<SlabDetailsSheet onEdit={editSelectedRecord} record={workspace.selectedRecord} />}
      fixedTable={workspace.view === "table"}
      table={
        <SlabRegisterTable
          filters={workspace.filters}
          onEdit={openEdit}
          onFiltersChange={workspace.setFilters}
          onNewBlock={openForm}
          onSelect={workspace.selectRecord}
          pendingCount={workspace.tableProps.pendingCount}
          selectedId={workspace.selectedId}
        />
      }
      workspace={workspace}
    />
  );
}
