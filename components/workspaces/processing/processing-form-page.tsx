"use client";

import { useParams, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ProcessingForm } from "@/components/forms/main/processing-form";
import { useRole } from "@/components/providers/role-provider";
import { useSessionUserId } from "@/components/providers/session-user-provider";
import { DataAreaError } from "@/components/shared/data-area-error";
import { FactoryFormRoute } from "@/components/shell/factory-form-route";
import { PROCESSING_PATH } from "@/constants/erp-navigation";
import type { FactoryFormPage } from "@/hooks/use-factory-form-page";
import { useFormDrafts } from "@/lib/stores/form-drafts";
import { parseFormRouteSearch } from "@/lib/validations/form-route";
import { parseProcessingStart } from "@/lib/validations/processing-start";
import { namedPieceRows } from "@/queries/processing/seed-slabs";
import { useProcessingEditSource } from "@/queries/processing/use-processing-edit-source";
import { useProcessingForm } from "@/queries/processing/use-processing-form";
import { useProcessingSeedSlabs } from "@/queries/processing/use-processing-piece-slabs";
import { useProcessingStartSlabs } from "@/queries/processing/use-processing-start-slabs";
import type { ProcessingStart } from "@/types/production-reports";
import { errorMessage } from "@/utils/error-message";
import { resumedFormDraft } from "@/utils/form-drafts";
import { decodeFormRouteId } from "@/utils/form-route";

interface ProcessingFormPageProps {
  mode: "new" | "edit";
}

/**
 * The processing create and edit routes. The route reads what the form starts from (the entry and
 * its reference, the slabs of a new log opened from the overview, and the pieces a saved or resumed
 * selection names), then paints the form under a loading overlay until those reads land. A plain
 * create (no start, no draft) paints at once. A missing or unknown start opens the plain form.
 */
export function ProcessingFormPage({ mode }: ProcessingFormPageProps) {
  const userId = useSessionUserId();
  const editSource = useProcessingEditSource(userId);
  const { id } = useParams<{ id?: string }>();
  const { resolved, role } = useRole();
  const draftsHydrated = useFormDrafts((state) => state.hasHydrated);
  const query = useSearchParams().toString();
  const search = useMemo(() => parseFormRouteSearch(mode, query), [mode, query]);
  const reference = mode === "edit" && id !== undefined ? decodeFormRouteId(id) : undefined;
  const form = useProcessingForm(userId, reference);
  const start = useMemo(
    () =>
      mode === "new" && !new URLSearchParams(query).has("draft")
        ? parseProcessingStart(query)
        : null,
    [mode, query]
  );
  const slabs = useProcessingStartSlabs(userId, start);
  const startingProcess = useMemo<ProcessingStart | undefined>(() => {
    if (start === null || !slabs.data || slabs.data.length === 0) return;
    return { selectedIds: slabs.data, stage: start.stage };
  }, [slabs.data, start]);
  const settled =
    !form.isPending &&
    (start === null || !slabs.isPending) &&
    (search.draft === undefined || (draftsHydrated && resolved));
  // The pieces are named once, when the reads above settle. The form keeps the draft it recovers
  // from the same state, so a later autosave must not start a new read and reload the form.
  const [seedPieces, setSeedPieces] = useState<string[] | null>(null);
  useEffect(() => {
    if (!settled || seedPieces !== null) return;
    const recovered = resumedFormDraft(useFormDrafts.getState().entries, {
      recoveryId: search.draft,
      role,
      section: "processing",
    })?.draft;
    setSeedPieces(
      namedPieceRows(form.data?.slabs, recovered ?? form.data?.entry?.operation, startingProcess)
    );
  }, [form.data, role, search.draft, seedPieces, settled, startingProcess]);
  const seeds = useProcessingSeedSlabs(userId, seedPieces ?? []);
  const readError = form.error ?? seeds.error;
  const ready = settled && seedPieces !== null && !seeds.loading;
  const retry = useCallback(async () => {
    await Promise.all([form.refetch(), seeds.refetch()]);
  }, [form.refetch, seeds.refetch]);
  const renderForm = useCallback(
    (page: FactoryFormPage) => {
      if (readError) {
        return (
          <DataAreaError
            message={errorMessage(readError, "The processing form could not be loaded.")}
            onRetry={retry}
          />
        );
      }
      return (
        <ProcessingForm
          data={form.data}
          editing={page.editing}
          initialDraft={page.editingDraft ?? form.data?.entry?.operation}
          key={page.formKey}
          onCancel={page.cancel}
          onSave={page.saveOperation}
          seedRows={seeds.rows}
          startingProcess={startingProcess}
        />
      );
    },
    [form.data, readError, retry, seeds.rows, startingProcess]
  );
  return (
    <FactoryFormRoute
      editSource={editSource}
      mode={mode}
      prefilled={start !== null}
      ready={ready}
      renderForm={renderForm}
      section="processing"
      sectionPath={PROCESSING_PATH}
    />
  );
}
