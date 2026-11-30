"use client";

import { SalesDetailsSheet } from "@/components/sheets/sales-details-sheet";
import { SalesTable } from "@/components/tables/sales-table";
import { FactoryRecordWorkspace } from "@/components/workspaces/shared/factory-record-workspace";
import { useFactoryRecordEditor } from "@/hooks/use-factory-record-editor";

export function SalesWorkspace() {
  const workspace = useFactoryRecordEditor("sales");
  return (
    <FactoryRecordWorkspace
      details={<SalesDetailsSheet record={workspace.selectedRecord} />}
      fixedTable={workspace.view === "table"}
      table={
        <SalesTable
          {...workspace.tableProps}
          onEdit={workspace.openEdit}
          onNewBlock={workspace.openForm}
        />
      }
      workspace={workspace}
    />
  );
}
