"use client";

import { PurchaseBatchForm } from "@/components/forms/main/purchase-batch-form";
import { useSessionUserId } from "@/components/providers/session-user-provider";
import { FactoryFormRoute } from "@/components/shell/factory-form-route";
import { BLOCKS_PURCHASES_PATH } from "@/constants/erp-navigation";
import type { FactoryFormPage } from "@/hooks/use-factory-form-page";
import { useBlockPurchaseEditSource } from "@/hooks/use-purchase-receiving-edit-source";
import { usePurchaseFormContext } from "@/queries/purchases/use-purchase-form-context";

interface BlockPurchaseFormPageProps {
  mode: "new" | "edit";
}

/** An edit opens the whole purchase in the batch form; a create opens the same form empty. */
function renderPurchaseForm(page: FactoryFormPage) {
  return (
    <PurchaseBatchForm
      editing={page.editing}
      initialDraft={page.editingDraft}
      key={page.formKey}
      onCancel={page.cancel}
      onSave={page.saveOperation}
    />
  );
}

/**
 * The block purchase create and edit routes: the form page owns its read, save and return. A create
 * paints at once and its next number fills in when the start read lands. An edit paints under a
 * loading overlay until its saved purchase and that read land, so it is editable when the overlay
 * lifts.
 */
export function BlockPurchaseFormPage({ mode }: BlockPurchaseFormPageProps) {
  const userId = useSessionUserId();
  const editSource = useBlockPurchaseEditSource(userId);
  const start = usePurchaseFormContext(userId);
  return (
    <FactoryFormRoute
      editSource={editSource}
      mode={mode}
      ready={!start.isPending}
      renderForm={renderPurchaseForm}
      section="blocks"
      sectionPath={BLOCKS_PURCHASES_PATH}
    />
  );
}
