"use client";

import { useSearchParams } from "next/navigation";
import { useCallback, useMemo } from "react";
import { ProcessingForm } from "@/components/forms/main/processing-form";
import { useSessionUserId } from "@/components/providers/session-user-provider";
import { FactoryFormRoute } from "@/components/shell/factory-form-route";
import { PROCESSING_PATH } from "@/constants/erp-navigation";
import type { FactoryFormPage } from "@/hooks/use-factory-form-page";
import { parseProcessingStart } from "@/lib/validations/processing-start";
import { useProcessingEditSource } from "@/queries/processing/use-processing-edit-source";
import { useProcessingStartSlabs } from "@/queries/processing/use-processing-start-slabs";
import type { ProcessingStart } from "@/types/production-reports";

interface ProcessingFormPageProps {
  mode: "new" | "edit";
}

/**
 * The processing create and edit routes. A new log opened from the overview names its block and
 * stage; its slabs are read here, before the form mounts, because the form starts from them. A
 * missing or unknown start, or a resumed draft, opens the plain form.
 */
export function ProcessingFormPage({ mode }: ProcessingFormPageProps) {
  const userId = useSessionUserId();
  const editSource = useProcessingEditSource(userId);
  const query = useSearchParams().toString();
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
  const renderForm = useCallback(
    (page: FactoryFormPage) => (
      <ProcessingForm
        initialDraft={page.editingDraft}
        key={page.formKey}
        onCancel={page.cancel}
        onSave={page.saveOperation}
        startingProcess={startingProcess}
      />
    ),
    [startingProcess]
  );
  return (
    <FactoryFormRoute
      editSource={editSource}
      mode={mode}
      ready={start === null || !slabs.isPending}
      renderForm={renderForm}
      section="processing"
      sectionPath={PROCESSING_PATH}
    />
  );
}
