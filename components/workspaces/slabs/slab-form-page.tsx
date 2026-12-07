"use client";

import { useParams } from "next/navigation";
import { useCallback } from "react";
import { SlabEditForm } from "@/components/forms/main/slab-edit-form";
import { useSessionUserId } from "@/components/providers/session-user-provider";
import { FactoryFormRoute } from "@/components/shell/factory-form-route";
import { SLABS_PATH } from "@/constants/erp-navigation";
import type { FactoryFormPage } from "@/hooks/use-factory-form-page";
import { useSlabEditSource } from "@/queries/slabs/use-slab-edit-source";
import { useSlabFormContext } from "@/queries/slabs/use-slab-form-context";
import { decodeFormRouteId } from "@/utils/form-route";

/**
 * The slab edit route. A slab is created only by a sawing job, so there is no create route. Slab
 * ids contain `/`, which the route carries percent-encoded. The form's source read is the same one
 * the editor prefetches, so the form paints under a loading overlay until it lands.
 */
export function SlabFormPage() {
  const userId = useSessionUserId();
  const editSource = useSlabEditSource(userId);
  const { id } = useParams<{ id?: string }>();
  const reference = id === undefined ? null : decodeFormRouteId(id);
  const read = useSlabFormContext(userId, reference);
  const renderSlabForm = useCallback(
    (page: FactoryFormPage) => (
      <SlabEditForm
        data={read.data}
        editing={page.editing}
        error={read.error}
        initialDraft={page.editingDraft}
        key={page.formKey}
        onCancel={page.cancel}
        onSave={page.saveOperation}
      />
    ),
    [read.data, read.error]
  );
  return (
    <FactoryFormRoute
      editSource={editSource}
      mode="edit"
      ready={reference === null || !read.isPending}
      renderForm={renderSlabForm}
      section="slabs"
      sectionPath={SLABS_PATH}
    />
  );
}
