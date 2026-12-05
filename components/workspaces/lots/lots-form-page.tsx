"use client";

import { useSearchParams } from "next/navigation";
import { useCallback, useMemo } from "react";
import { InventoryForm } from "@/components/forms/main/inventory-form";
import { useSessionUserId } from "@/components/providers/session-user-provider";
import { FactoryFormRoute } from "@/components/shell/factory-form-route";
import { LOTS_PATH } from "@/constants/erp-navigation";
import type { FactoryFormPage } from "@/hooks/use-factory-form-page";
import { parseLotStart } from "@/lib/validations/lot-start";
import { useLotEditSource } from "@/queries/lots/use-lot-edit-source";

interface LotFormPageProps {
  mode: "new" | "edit";
}

/**
 * The lot create and edit routes. A create from the organise dialog names its slabs; an edit from a
 * row's quoted price names the focus. A resumed draft keeps its own selection, so the slabs are
 * dropped for it.
 */
export function LotFormPage({ mode }: LotFormPageProps) {
  const userId = useSessionUserId();
  const editSource = useLotEditSource(userId);
  const query = useSearchParams().toString();
  const start = useMemo(() => parseLotStart(query), [query]);
  const resumes = new URLSearchParams(query).has("draft");
  const focusQuotedPrice = mode === "edit" && start.focusQuotedPrice;
  const startingSlabIds = mode === "new" && !resumes ? start.startingSlabIds : undefined;
  const renderForm = useCallback(
    (page: FactoryFormPage) => (
      <InventoryForm
        focusQuotedPrice={focusQuotedPrice}
        initialDraft={page.editingDraft}
        key={page.formKey}
        onCancel={page.cancel}
        onSave={page.saveOperation}
        startingSlabIds={startingSlabIds}
      />
    ),
    [focusQuotedPrice, startingSlabIds]
  );
  return (
    <FactoryFormRoute
      editSource={editSource}
      mode={mode}
      renderForm={renderForm}
      section="lots"
      sectionPath={LOTS_PATH}
    />
  );
}
