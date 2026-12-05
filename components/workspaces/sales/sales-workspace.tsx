"use client";

import { useMemo } from "react";
import { SalesDetailsSheet } from "@/components/sheets/sales-details-sheet";
import { SalesTable } from "@/components/tables/sales-table";
import { FactoryRecordWorkspace } from "@/components/workspaces/shared/factory-record-workspace";
import { useRecordWorkspace } from "@/hooks/use-record-workspace";
import { formRecords } from "@/lib/factory/form-context";

const noop = () => undefined;

/**
 * Sales has no form. A sale is recorded from a booking's dispatch, so the table only reads: its
 * edit and create actions do nothing, as they did when the section shared the in-page editor.
 */
export function SalesWorkspace() {
  const workspace = useRecordWorkspace("sales");
  const draftRecords = useMemo(() => formRecords(), []);
  return (
    <FactoryRecordWorkspace
      details={<SalesDetailsSheet record={workspace.selectedRecord} />}
      fixedTable
      table={<SalesTable {...workspace.tableProps} onEdit={noop} onNewBlock={noop} />}
      workspace={{
        ...workspace,
        draftKey: "sales:table",
        draftProps: {
          enabled: false,
          onExit: noop,
          onResume: noop,
          records: draftRecords,
          section: "sales",
        },
        draftWorkspaceProps: { enabled: false, onResume: noop, section: "sales" },
        view: "table" as const,
      }}
    />
  );
}
