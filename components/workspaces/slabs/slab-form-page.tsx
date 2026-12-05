"use client";

import { SlabEditForm } from "@/components/forms/main/slab-edit-form";
import { useSessionUserId } from "@/components/providers/session-user-provider";
import { FactoryFormRoute } from "@/components/shell/factory-form-route";
import { SLABS_PATH } from "@/constants/erp-navigation";
import type { FactoryFormPage } from "@/hooks/use-factory-form-page";
import { useSlabEditSource } from "@/queries/slabs/use-slab-edit-source";

function renderSlabForm(page: FactoryFormPage) {
  return (
    <SlabEditForm
      initialDraft={page.editingDraft}
      key={page.formKey}
      onCancel={page.cancel}
      onSave={page.saveOperation}
    />
  );
}

/**
 * The slab edit route. A slab is created only by a sawing job, so there is no create route. Slab
 * ids contain `/`, which the route carries percent-encoded.
 */
export function SlabFormPage() {
  const userId = useSessionUserId();
  const editSource = useSlabEditSource(userId);
  return (
    <FactoryFormRoute
      editSource={editSource}
      mode="edit"
      renderForm={renderSlabForm}
      section="slabs"
      sectionPath={SLABS_PATH}
    />
  );
}
