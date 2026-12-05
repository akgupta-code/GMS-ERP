"use client";

import { SawingForm } from "@/components/forms/main/sawing-form";
import { useSessionUserId } from "@/components/providers/session-user-provider";
import { FactoryFormRoute } from "@/components/shell/factory-form-route";
import { SAWING_PATH } from "@/constants/erp-navigation";
import type { FactoryFormPage } from "@/hooks/use-factory-form-page";
import { useSawingEditSource } from "@/queries/sawing/use-sawing-edit-source";

interface SawingFormPageProps {
  mode: "new" | "edit";
}

function renderSawingForm(page: FactoryFormPage) {
  return (
    <SawingForm
      initialDraft={page.editingDraft}
      key={page.formKey}
      onCancel={page.cancel}
      onSave={page.saveOperation}
    />
  );
}

/** The sawing create and edit routes: the form page owns its read, save and return. */
export function SawingFormPage({ mode }: SawingFormPageProps) {
  const userId = useSessionUserId();
  const editSource = useSawingEditSource(userId);
  return (
    <FactoryFormRoute
      editSource={editSource}
      mode={mode}
      renderForm={renderSawingForm}
      section="sawing"
      sectionPath={SAWING_PATH}
    />
  );
}
