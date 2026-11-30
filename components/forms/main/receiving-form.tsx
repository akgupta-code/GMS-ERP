"use client";

import { ArrowLeftIcon, CheckIcon } from "lucide-react";
import { useMemo } from "react";
import { DraftCancelButton } from "@/components/forms/fields/draft-cancel-button";
import { NotesField } from "@/components/forms/fields/notes-field";
import { ReceivingTransportRateField } from "@/components/forms/fields/receiving-transport-rate-field";
import { FormContextPending } from "@/components/forms/parts/form-context-state";
import { OperationFields } from "@/components/forms/parts/operation-fields";
import { OperationSummary } from "@/components/forms/parts/operation-summary";
import { ReceivingBlockSelection } from "@/components/forms/parts/receiving-block-selection";
import { RecoverableForm } from "@/components/forms/parts/recoverable-form";
import { useRole } from "@/components/providers/role-provider";
import { useSessionUserId } from "@/components/providers/session-user-provider";
import { Button } from "@/components/ui/button";
import { FieldError, FieldGroup, FieldSet } from "@/components/ui/field";
import { useFactoryOperationForm } from "@/hooks/use-factory-operation-form";
import { useFormHeadingFocus } from "@/hooks/use-form-heading-focus";
import { sectionConfig } from "@/lib/factory/data";
import { formatFactoryCode } from "@/lib/factory/factory-codes";
import { createFactoryFormContext } from "@/lib/factory/form-context";
import { getSectionActionLabel } from "@/lib/shell/access";
import { useReceivingFormContext } from "@/queries/receipts/use-receiving-form-context";
import type { FactoryFormInput } from "@/types/factory-form";
import type { FactoryFormContextInput } from "@/types/factory-form-context";

interface ReceivingFormProps extends Omit<FactoryFormInput, "records" | "section"> {}

/**
 * The receiving form reads the next `RCV-n` and the receipt's own blocks; the block picker reads
 * the chosen quarry's unreceived blocks a page at a time (`ReceivingBlockSelection`).
 */
export function ReceivingForm({ initialDraft, onCancel, onSave }: ReceivingFormProps) {
  const userId = useSessionUserId();
  const { role } = useRole();
  const read = useReceivingFormContext(userId, initialDraft?.selectedIds ?? []);
  const heading = initialDraft
    ? `Edit ${sectionConfig.receiving.singular.toLowerCase()}`
    : getSectionActionLabel(role, "receiving");
  if (read.error !== null) {
    return (
      <FormContextPending
        backLabel={`Back to ${sectionConfig.receiving.label.toLowerCase()}`}
        error={read.error}
        heading={heading}
        onCancel={onCancel}
      />
    );
  }
  // An edit waits for the read its editor prefetched; a create paints at once and fills the
  // reference when it lands.
  if (initialDraft !== undefined && read.data === undefined) {
    return (
      <FormContextPending
        backLabel={`Back to ${sectionConfig.receiving.label.toLowerCase()}`}
        error={null}
        heading={heading}
        onCancel={onCancel}
      />
    );
  }
  return (
    <ReceivingFields
      data={read.data}
      initialDraft={initialDraft}
      onCancel={onCancel}
      onSave={onSave}
    />
  );
}

function ReceivingFields({
  data,
  initialDraft,
  onCancel,
  onSave,
}: ReceivingFormProps & { data?: FactoryFormContextInput }) {
  const context = useMemo(() => createFactoryFormContext(data), [data]);
  const {
    draft,
    error,
    fields,
    hasEligibleBlock,
    master,
    role,
    submit,
    submitting,
    update,
    updateNotes,
    updateValue,
  } = useFactoryOperationForm({
    // A create can resume a draft saved before its reference landed, so a blank id fills when the
    // read arrives; the hook keeps any id a draft already has.
    awaitingReference: initialDraft === undefined,
    context,
    initialDraft,
    onCancel,
    onSave,
    section: "receiving",
  });
  const headingRef = useFormHeadingFocus();

  return (
    <div className="erp-preview-form mx-auto flex w-full max-w-6xl flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Button
            aria-label={`Back to ${sectionConfig.receiving.label.toLowerCase()}`}
            onClick={onCancel}
            size="icon-sm"
            type="button"
            variant="ghost"
          >
            <ArrowLeftIcon />
          </Button>
          <h1
            className="font-heading font-semibold text-3xl tracking-tight"
            ref={headingRef}
            tabIndex={-1}
          >
            {initialDraft
              ? `Edit ${sectionConfig.receiving.singular.toLowerCase()}`
              : getSectionActionLabel(role, "receiving")}
          </h1>
        </div>
        <code
          aria-atomic="true"
          aria-live="polite"
          className="font-medium font-mono text-sm"
          id="factory-reference-summary"
        >
          {formatFactoryCode(draft.id) || "—"}
        </code>
      </div>
      <RecoverableForm
        className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_260px]"
        onSubmit={submit}
      >
        <FieldGroup>
          <FieldSet aria-label={sectionConfig.receiving.singular}>
            <FieldGroup className="grid gap-5 sm:grid-cols-2">
              <OperationFields
                draft={draft}
                fields={fields}
                initialDraft={initialDraft}
                master={master}
                onChange={updateValue}
                records={context.records}
                section="receiving"
              />
            </FieldGroup>
          </FieldSet>
          {role === "admin" && (
            <ReceivingTransportRateField labels={draft.labels} values={draft.values} />
          )}
          <ReceivingBlockSelection
            draft={draft}
            initialDraft={initialDraft}
            onChange={update}
            onValueChange={updateValue}
            records={context.records}
          />
          <NotesField id="factory-notes" onChange={updateNotes} value={draft.values.notes ?? ""} />
          {error !== null && <FieldError role="alert">{error}</FieldError>}
          <div className="erp-form-footer flex flex-wrap justify-end gap-2">
            <div className="erp-form-actions flex items-center gap-2">
              <DraftCancelButton onCancel={onCancel} />
              <Button
                disabled={submitting || !hasEligibleBlock || draft.id.trim() === ""}
                type="submit"
              >
                <CheckIcon data-icon="inline-start" />
                {initialDraft ? "Save changes" : "Save receipt"}
              </Button>
            </div>
          </div>
        </FieldGroup>
        <OperationSummary
          draft={draft}
          master={master}
          records={context.records}
          role={role}
          section="receiving"
        />
      </RecoverableForm>
    </div>
  );
}
