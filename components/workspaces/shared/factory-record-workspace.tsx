"use client";

import type { ComponentProps, ReactNode } from "react";
import type { FormDraftProvider } from "@/components/providers/form-draft-provider";
import { BackDismissibleSheet } from "@/components/sheets/shared/back-dismissible-sheet";
import { FactoryFormShell } from "@/components/shell/factory-form-shell";
import type { FormDraftWorkspace } from "@/components/shell/form-draft-workspace";
import type { RecordView } from "@/lib/factory/data";

/** The workspace state the shell reads; each list workspace provides it from its list hook. */
interface FactoryRecordWorkspaceState {
  detailsOpen: boolean;
  draftKey: string;
  draftProps: Omit<ComponentProps<typeof FormDraftProvider>, "children">;
  draftWorkspaceProps: Omit<ComponentProps<typeof FormDraftWorkspace>, "children">;
  setDetailsOpen: (open: boolean) => void;
  view: RecordView;
}

interface FactoryRecordWorkspaceProps {
  /** The details sheet's content; the shell owns the dismissible sheet around it. */
  details: ReactNode;
  /** Keep the table view at the shell's height instead of letting it scroll with the page. */
  fixedTable?: boolean;
  /** Dialogs mounted after the workspace body and before the details sheet. */
  overlays?: ReactNode;
  /** Table-view content rendered before `table`, such as a dashboard page. */
  overview?: ReactNode;
  /** The list, mounted with the workspace's shell. */
  table?: ReactNode;
  workspace: FactoryRecordWorkspaceState;
}

/**
 * The list skeleton every record module shares: the overview and table, the dialogs, then the
 * details sheet. Forms are routes of their own, so the list never mounts a form.
 */
export function FactoryRecordWorkspace({
  details,
  fixedTable = false,
  overlays,
  overview,
  table,
  workspace,
}: FactoryRecordWorkspaceProps) {
  const { detailsOpen, draftKey, draftProps, draftWorkspaceProps, setDetailsOpen, view } =
    workspace;
  return (
    <>
      <FactoryFormShell
        draftKey={draftKey}
        draftProps={draftProps}
        draftWorkspaceProps={draftWorkspaceProps}
        fixedTable={fixedTable}
        view={view}
      >
        {overview}
        {table}
      </FactoryFormShell>
      {overlays}
      <BackDismissibleSheet onOpenChange={setDetailsOpen} open={detailsOpen}>
        {details}
      </BackDismissibleSheet>
    </>
  );
}
