"use client";

import { DressingForm } from "@/components/forms/main/dressing-form";
import { useSessionUserId } from "@/components/providers/session-user-provider";
import { FactoryFormRoute } from "@/components/shell/factory-form-route";
import { PIECES_PATH } from "@/constants/erp-navigation";
import type { FactoryFormPage } from "@/hooks/use-factory-form-page";
import { useDressingCandidates } from "@/queries/dressing/use-dressing-candidates";
import { useDressingEditSource } from "@/queries/dressing/use-dressing-edit-source";
import { useDressingFormContext } from "@/queries/dressing/use-dressing-form-context";

interface DressingFormPageProps {
  mode: "new" | "edit";
}

function renderDressingForm(page: FactoryFormPage) {
  return (
    <DressingForm
      editing={page.editing}
      initialDraft={page.editingDraft}
      key={page.formKey}
      onCancel={page.cancel}
      onSave={page.saveOperation}
    />
  );
}

/**
 * The dressing create and edit routes: the form page owns its read, save and return. A create paints
 * at once; its next reference and the picker's first page fill in when they land. An edit's editor
 * loads the dressing the form reads, and the form paints under a loading overlay until it lands.
 */
export function DressingFormPage({ mode }: DressingFormPageProps) {
  const userId = useSessionUserId();
  const editSource = useDressingEditSource(userId);
  const creating = mode === "new";
  const start = useDressingFormContext(userId, null, creating);
  const candidates = useDressingCandidates(userId, creating);
  return (
    <FactoryFormRoute
      editSource={editSource}
      mode={mode}
      ready={!(creating && (start.isPending || candidates.isLoading))}
      renderForm={renderDressingForm}
      section="pieces"
      sectionPath={PIECES_PATH}
    />
  );
}
