"use client";

import { ReceivingForm } from "@/components/forms/main/receiving-form";
import { useSessionUserId } from "@/components/providers/session-user-provider";
import { FactoryFormRoute } from "@/components/shell/factory-form-route";
import { BLOCKS_RECEIVED_PATH } from "@/constants/erp-navigation";
import type { FactoryFormPage } from "@/hooks/use-factory-form-page";
import { useReceivingEditSource } from "@/hooks/use-purchase-receiving-edit-source";

interface ReceivingFormPageProps {
  mode: "new" | "edit";
}

function renderReceivingForm(page: FactoryFormPage) {
  return (
    <ReceivingForm
      initialDraft={page.editingDraft}
      key={page.formKey}
      onCancel={page.cancel}
      onSave={page.saveOperation}
    />
  );
}

/** The received-blocks create and edit routes: the form page owns its read, save and return. */
export function ReceivingFormPage({ mode }: ReceivingFormPageProps) {
  const userId = useSessionUserId();
  const editSource = useReceivingEditSource(userId);
  return (
    <FactoryFormRoute
      editSource={editSource}
      mode={mode}
      renderForm={renderReceivingForm}
      section="receiving"
      sectionPath={BLOCKS_RECEIVED_PATH}
    />
  );
}
