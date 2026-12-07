"use client";

import { useParams } from "next/navigation";
import type { ReactNode } from "react";
import { FactoryFormShell } from "@/components/shell/factory-form-shell";
import { type FactoryFormPage, useFactoryFormPage } from "@/hooks/use-factory-form-page";
import type { FactorySectionId } from "@/lib/factory/data";
import type { FactoryEditSource } from "@/types/factory-edit-record";
import { decodeFormRouteId } from "@/utils/form-route";

interface FactoryFormRouteProps {
  editSource: FactoryEditSource;
  mode: "new" | "edit";
  /**
   * True when a create opens filled with existing data (a processing start, a lot organised from a
   * block). Such a create loads that data like an edit, so it waits under the overlay. Edits and
   * resumed drafts always wait; a plain create never does.
   */
  prefilled?: boolean;
  /** False while the form's own start (its extra reads) is still loading. Read only when covered. */
  ready?: boolean;
  /**
   * The section's form. `loading` is true while the record or the form's start is still on the way.
   * The form mounts blank and remounts once the record lands, so it takes `editing` from the page.
   */
  renderForm: (page: FactoryFormPage, loading: boolean) => ReactNode;
  section: FactorySectionId;
  /** The section's route base: its list is this path, and its forms sit below it. */
  sectionPath: string;
}

/**
 * A section's create or edit route. It reads the edited row's id from the route and opens the form's
 * page state. An edit, a create that opens prefilled, and a resumed draft paint the form under a
 * loading overlay until their data is ready; the draft provider waits for that data too, so a draft
 * is never checked or written against the blank form that paints first. A plain create paints at
 * once with its draft provider live, and its reference fills in when its read lands.
 */
export function FactoryFormRoute({
  editSource,
  mode,
  prefilled = false,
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
  const covered = mode === "edit" || prefilled || page.resumes;
  const loading = covered && !(ready && page.ready);
  return (
    <FactoryFormShell
      draftKey={`${page.draftKey}:${loading ? "loading" : "form"}`}
      draftProps={{ ...page.draftProps, enabled: !loading }}
      draftWorkspaceProps={page.draftWorkspaceProps}
      loading={loading}
      view="form"
    >
      {renderForm(page, loading)}
    </FactoryFormShell>
  );
}
