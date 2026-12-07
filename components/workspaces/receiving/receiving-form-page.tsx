"use client";

import { ReceivingForm } from "@/components/forms/main/receiving-form";
import { useSessionUserId } from "@/components/providers/session-user-provider";
import { FactoryFormRoute } from "@/components/shell/factory-form-route";
import { BLOCKS_RECEIVED_PATH } from "@/constants/erp-navigation";
import type { FactoryFormPage } from "@/hooks/use-factory-form-page";
import { useReceivingEditSource } from "@/hooks/use-purchase-receiving-edit-source";
import { useReceivingFormContext } from "@/queries/receipts/use-receiving-form-context";

interface ReceivingFormPageProps {
  mode: "new" | "edit";
}

function renderReceivingForm(page: FactoryFormPage) {
  return (
    <ReceivingForm
      editing={page.editing}
      initialDraft={page.editingDraft}
      key={page.formKey}
      onCancel={page.cancel}
      onSave={page.saveOperation}
    />
  );
}

/**
 * The received-blocks create and edit routes: the form page owns its read, save and return. A create
 * paints at once and its next `RCV-n` fills in when its start read lands. An edit's editor loads the
 * receipt's form read, and the form paints under a loading overlay until it lands.
 */
export function ReceivingFormPage({ mode }: ReceivingFormPageProps) {
  const userId = useSessionUserId();
  const editSource = useReceivingEditSource(userId);
  const creating = mode === "new";
  const start = useReceivingFormContext(userId, [], creating);
  return (
    <FactoryFormRoute
      editSource={editSource}
      mode={mode}
      ready={!(creating && start.isPending)}
      renderForm={renderReceivingForm}
      section="receiving"
      sectionPath={BLOCKS_RECEIVED_PATH}
    />
  );
}
