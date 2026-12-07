"use client";

import { SawingForm } from "@/components/forms/main/sawing-form";
import { useSessionUserId } from "@/components/providers/session-user-provider";
import { FactoryFormRoute } from "@/components/shell/factory-form-route";
import { SAWING_PATH } from "@/constants/erp-navigation";
import type { FactoryFormPage } from "@/hooks/use-factory-form-page";
import { useSawingEditSource } from "@/queries/sawing/use-sawing-edit-source";
import { useSawingFormContext } from "@/queries/sawing/use-sawing-form-context";
import { useSawingPieceCandidates } from "@/queries/sawing/use-sawing-piece-candidates";

interface SawingFormPageProps {
  mode: "new" | "edit";
}

function renderSawingForm(page: FactoryFormPage) {
  return (
    <SawingForm
      editing={page.editing}
      initialDraft={page.editingDraft}
      key={page.formKey}
      onCancel={page.cancel}
      onSave={page.saveOperation}
    />
  );
}

/**
 * The sawing create and edit routes: the form page owns its read, save and return. A create paints
 * at once; its next reference and the picker's first page fill in when they land. An edit's editor
 * loads the job the form reads, and the form paints under a loading overlay until it lands.
 */
export function SawingFormPage({ mode }: SawingFormPageProps) {
  const userId = useSessionUserId();
  const editSource = useSawingEditSource(userId);
  const creating = mode === "new";
  const start = useSawingFormContext(userId, null, creating);
  const candidates = useSawingPieceCandidates(userId, creating);
  return (
    <FactoryFormRoute
      editSource={editSource}
      mode={mode}
      ready={!(creating && (start.isPending || candidates.isLoading))}
      renderForm={renderSawingForm}
      section="sawing"
      sectionPath={SAWING_PATH}
    />
  );
}
