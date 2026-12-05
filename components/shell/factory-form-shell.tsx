"use client";

import type { ComponentProps, ReactNode } from "react";
import { FormDraftProvider } from "@/components/providers/form-draft-provider";
import { FormDraftWorkspace } from "@/components/shell/form-draft-workspace";
import { WorkspaceContent } from "@/components/shell/workspace-content";
import type { RecordView } from "@/lib/factory/data";

interface FactoryFormShellProps {
  children: ReactNode;
  /** Remounts the draft provider when the form it guards changes. */
  draftKey: string;
  draftProps: Omit<ComponentProps<typeof FormDraftProvider>, "children">;
  draftWorkspaceProps: Omit<ComponentProps<typeof FormDraftWorkspace>, "children">;
  /** Keep the table view at the shell's height instead of letting it scroll with the page. */
  fixedTable?: boolean;
  view: RecordView;
}

/**
 * The workspace frame a factory record view sits in: the content area, then the draft guard that
 * shares the form's saved draft and its resume notice.
 */
export function FactoryFormShell({
  children,
  draftKey,
  draftProps,
  draftWorkspaceProps,
  fixedTable = false,
  view,
}: FactoryFormShellProps) {
  return (
    <WorkspaceContent fixedTable={fixedTable} view={view}>
      <FormDraftProvider {...draftProps} key={draftKey}>
        <FormDraftWorkspace {...draftWorkspaceProps}>{children}</FormDraftWorkspace>
      </FormDraftProvider>
    </WorkspaceContent>
  );
}
