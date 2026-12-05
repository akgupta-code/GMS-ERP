"use client";

import { useParams } from "next/navigation";
import type { ReactNode } from "react";
import { FormContextSkeleton } from "@/components/forms/parts/form-context-state";
import { FactoryFormShell } from "@/components/shell/factory-form-shell";
import { type FactoryFormPage, useFactoryFormPage } from "@/hooks/use-factory-form-page";
import type { FactorySectionId } from "@/lib/factory/data";
import type { FactoryEditSource } from "@/types/factory-edit-record";
import { decodeFormRouteId } from "@/utils/form-route";

interface FactoryFormRouteProps {
  editSource: FactoryEditSource;
  mode: "new" | "edit";
  /** False while the form's own start (its extra reads) is still loading; the skeleton stays. */
  ready?: boolean;
  /** The section's form, rendered once its record is ready. */
  renderForm: (page: FactoryFormPage) => ReactNode;
  section: FactorySectionId;
  /** The section's route base: its list is this path, and its forms sit below it. */
  sectionPath: string;
}

/**
 * A section's create or edit route. It reads the edited row's id from the route, opens the form's
 * page state, and shows the form's skeleton until the record is ready.
 */
export function FactoryFormRoute({
  editSource,
  mode,
  ready = true,
  renderForm,
  section,
  sectionPath,
}: FactoryFormRouteProps) {
  const { id } = useParams<{ id?: string }>();
  const page = useFactoryFormPage({
    editSource,
    mode,
    reference: mode === "edit" && id !== undefined ? decodeFormRouteId(id) : undefined,
    section,
    sectionPath,
  });
  return (
    <FactoryFormShell
      draftKey={page.draftKey}
      draftProps={page.draftProps}
      draftWorkspaceProps={page.draftWorkspaceProps}
      view="form"
    >
      {ready && page.ready ? (
        renderForm(page)
      ) : (
        <div className="erp-preview-form mx-auto flex w-full max-w-6xl flex-col gap-6">
          <FormContextSkeleton />
        </div>
      )}
    </FactoryFormShell>
  );
}
