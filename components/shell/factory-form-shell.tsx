"use client";

import type { ComponentProps, ReactNode } from "react";
import { FormLoadingOverlay } from "@/components/forms/parts/form-loading-overlay";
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
  /**
   * When set, the form is covered by a loading overlay while true. The overlay wraps the keyed draft
   * provider, so it survives the remount that lands the loaded record and can fade out.
   */
  loading?: boolean;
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
  loading,
  view,
}: FactoryFormShellProps) {
  const guarded = (
    <FormDraftProvider {...draftProps} key={draftKey}>
      <FormDraftWorkspace {...draftWorkspaceProps}>{children}</FormDraftWorkspace>
    </FormDraftProvider>
  );
  const content = (
    <WorkspaceContent fixedTable={fixedTable} view={view}>
      {guarded}
    </WorkspaceContent>
  );
  if (loading === undefined) return content;
  // The overlay wraps the scroll container, not its children, so it covers the whole content area
  // (padding included) and stays put while the keyed draft provider remounts beneath it.
  return (
    <FormLoadingOverlay fillArea loading={loading}>
      {content}
    </FormLoadingOverlay>
  );
}
