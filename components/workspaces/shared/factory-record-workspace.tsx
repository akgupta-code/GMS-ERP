"use client";

import type { ComponentProps, ReactNode } from "react";
import { FormContextSkeleton } from "@/components/forms/parts/form-context-state";
import { FormDraftProvider } from "@/components/providers/form-draft-provider";
import { BackDismissibleSheet } from "@/components/sheets/shared/back-dismissible-sheet";
import { FormDraftWorkspace } from "@/components/shell/form-draft-workspace";
import { WorkspaceContent } from "@/components/shell/workspace-content";
import type { RecordView } from "@/lib/factory/data";

/** The workspace state the shell reads; `useFactoryRecordEditor` and `useBookingsWorkspace` both provide it. */
interface FactoryRecordWorkspaceState {
  detailsOpen: boolean;
  draftKey: string;
  draftProps: Omit<ComponentProps<typeof FormDraftProvider>, "children">;
  draftWorkspaceProps: Omit<ComponentProps<typeof FormDraftWorkspace>, "children">;
  /** An entry that opens a form is still being applied, so its table must not mount yet. */
  entryPending?: boolean;
  setDetailsOpen: (open: boolean) => void;
  view: RecordView;
}

interface FactoryRecordWorkspaceProps {
  /** The details sheet's content; the shell owns the dismissible sheet around it. */
  details: ReactNode;
  /** Keep the table view at the shell's height instead of letting it scroll with the page. */
  fixedTable?: boolean;
  /** The create or edit form, mounted only in a form or edit view. */
  form?: ReactNode;
  /** Wrap the body in the draft provider and workspace; false leaves the body bare. */
  formDrafts?: boolean;
  /** Dialogs mounted after the workspace body and before the details sheet. */
  overlays?: ReactNode;
  /** Table-view content rendered before `table`, such as a dashboard page. */
  overview?: ReactNode;
  /** The list view, mounted only in the table view. */
  table?: ReactNode;
  workspace: FactoryRecordWorkspaceState;
}

/** The workspace skeleton every record module shares: list or form body, then details. */
export function FactoryRecordWorkspace({
  details,
  formDrafts = true,
  fixedTable = false,
  form,
  overlays,
  overview,
  table,
  workspace,
}: FactoryRecordWorkspaceProps) {
  const {
    detailsOpen,
    draftKey,
    draftProps,
    draftWorkspaceProps,
    entryPending = false,
    setDetailsOpen,
    view,
  } = workspace;
  const body = (
    <>
      {view === "table" && overview}
      {view === "table" && entryPending && (
        // The entry opens a form; its shell stands in until the entry's records are ready.
        <div className="erp-preview-form mx-auto flex w-full max-w-6xl flex-col gap-6">
          <FormContextSkeleton />
        </div>
      )}
      {view === "table" && !entryPending && table}
      {view !== "table" && form}
    </>
  );
  return (
    <>
      <WorkspaceContent fixedTable={fixedTable} view={view}>
        {formDrafts ? (
          <FormDraftProvider {...draftProps} key={draftKey}>
            <FormDraftWorkspace {...draftWorkspaceProps}>{body}</FormDraftWorkspace>
          </FormDraftProvider>
        ) : (
          body
        )}
      </WorkspaceContent>
      {overlays}
      <BackDismissibleSheet onOpenChange={setDetailsOpen} open={detailsOpen}>
        {details}
      </BackDismissibleSheet>
    </>
  );
}
