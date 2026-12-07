"use client";

import { useParams, useSearchParams } from "next/navigation";
import { useCallback, useMemo } from "react";
import { InventoryForm } from "@/components/forms/main/inventory-form";
import { useRole } from "@/components/providers/role-provider";
import { useSessionUserId } from "@/components/providers/session-user-provider";
import { FactoryFormRoute } from "@/components/shell/factory-form-route";
import { LOTS_PATH } from "@/constants/erp-navigation";
import type { FactoryFormPage } from "@/hooks/use-factory-form-page";
import { useLotFormReads } from "@/hooks/use-lot-form-reads";
import { parseFormRouteSearch } from "@/lib/validations/form-route";
import { parseLotStart } from "@/lib/validations/lot-start";
import { useLotEditSource } from "@/queries/lots/use-lot-edit-source";
import { decodeFormRouteId } from "@/utils/form-route";

interface LotFormPageProps {
  mode: "new" | "edit";
}

/**
 * The lot create and edit routes. A create from the organise dialog names its slabs, so it opens
 * prefilled and waits under the loading overlay for its seed pieces; a plain create paints at once.
 * An edit from a row's quoted price names the focus. A resumed draft keeps its own selection, so the
 * slabs are dropped for it. The lot's form context and seed pieces are read here, so the overlay
 * covers them and the form mounts with its data.
 */
export function LotFormPage({ mode }: LotFormPageProps) {
  const userId = useSessionUserId();
  const { role } = useRole();
  const editSource = useLotEditSource(userId);
  const { id } = useParams<{ id?: string }>();
  const query = useSearchParams().toString();
  const start = useMemo(() => parseLotStart(query), [query]);
  const recoveryId = useMemo(() => parseFormRouteSearch(mode, query).draft, [mode, query]);
  const resumes = recoveryId !== undefined;
  const focusQuotedPrice = mode === "edit" && start.focusQuotedPrice;
  const startingSlabIds = mode === "new" && !resumes ? start.startingSlabIds : undefined;
  const lotCode = mode === "edit" && id !== undefined ? decodeFormRouteId(id) : null;
  const reads = useLotFormReads({ lotCode, recoveryId, role, startingSlabIds, userId });
  const renderForm = useCallback(
    (page: FactoryFormPage) => (
      <InventoryForm
        editing={page.editing}
        focusQuotedPrice={focusQuotedPrice}
        initialDraft={page.editingDraft}
        key={page.formKey}
        onCancel={page.cancel}
        onSave={page.saveOperation}
        reads={reads}
        startingSlabIds={startingSlabIds}
      />
    ),
    [focusQuotedPrice, reads, startingSlabIds]
  );
  return (
    <FactoryFormRoute
      editSource={editSource}
      mode={mode}
      prefilled={startingSlabIds !== undefined}
      ready={reads.ready}
      renderForm={renderForm}
      section="lots"
      sectionPath={LOTS_PATH}
    />
  );
}
