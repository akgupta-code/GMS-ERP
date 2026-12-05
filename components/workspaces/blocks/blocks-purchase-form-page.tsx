"use client";

import { BlockPurchaseEditForm } from "@/components/forms/main/block-purchase-edit-form";
import { PurchaseBatchForm } from "@/components/forms/main/purchase-batch-form";
import { useSessionUserId } from "@/components/providers/session-user-provider";
import { FactoryFormRoute } from "@/components/shell/factory-form-route";
import { BLOCKS_PURCHASES_PATH } from "@/constants/erp-navigation";
import type { FactoryFormPage } from "@/hooks/use-factory-form-page";
import { useBlockPurchaseEditSource } from "@/hooks/use-purchase-receiving-edit-source";

interface BlockPurchaseFormPageProps {
  mode: "new" | "edit";
}

/** An edit opens the purchase's own form; a create opens the batch form. */
function renderPurchaseForm(page: FactoryFormPage) {
  return page.editingDraft ? (
    <BlockPurchaseEditForm
      initialDraft={page.editingDraft}
      key={page.formKey}
      onCancel={page.cancel}
      onSave={page.saveOperation}
    />
  ) : (
    <PurchaseBatchForm key={page.formKey} onCancel={page.cancel} onSave={page.saveOperation} />
  );
}

/** The block purchase create and edit routes: the form page owns its read, save and return. */
export function BlockPurchaseFormPage({ mode }: BlockPurchaseFormPageProps) {
  const userId = useSessionUserId();
  const editSource = useBlockPurchaseEditSource(userId);
  return (
    <FactoryFormRoute
      editSource={editSource}
      mode={mode}
      renderForm={renderPurchaseForm}
      section="blocks"
      sectionPath={BLOCKS_PURCHASES_PATH}
    />
  );
}
