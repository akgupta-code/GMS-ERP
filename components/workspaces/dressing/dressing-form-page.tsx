"use client";

import { DressingForm } from "@/components/forms/main/dressing-form";
import { useSessionUserId } from "@/components/providers/session-user-provider";
import { FactoryFormRoute } from "@/components/shell/factory-form-route";
import { PIECES_PATH } from "@/constants/erp-navigation";
import type { FactoryFormPage } from "@/hooks/use-factory-form-page";
import { useDressingEditSource } from "@/queries/dressing/use-dressing-edit-source";

interface DressingFormPageProps {
  mode: "new" | "edit";
}

function renderDressingForm(page: FactoryFormPage) {
  return (
    <DressingForm
      initialDraft={page.editingDraft}
      key={page.formKey}
      onCancel={page.cancel}
      onSave={page.saveOperation}
    />
  );
}

/** The dressing create and edit routes: the form page owns its read, save and return. */
export function DressingFormPage({ mode }: DressingFormPageProps) {
  const userId = useSessionUserId();
  const editSource = useDressingEditSource(userId);
  return (
    <FactoryFormRoute
      editSource={editSource}
      mode={mode}
      renderForm={renderDressingForm}
      section="pieces"
      sectionPath={PIECES_PATH}
    />
  );
}
