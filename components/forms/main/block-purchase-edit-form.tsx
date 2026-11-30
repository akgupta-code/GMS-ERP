"use client";

import { ArrowLeftIcon, CheckIcon } from "lucide-react";
import { DraftCancelButton } from "@/components/forms/fields/draft-cancel-button";
import { NotesField } from "@/components/forms/fields/notes-field";
import { FormContextPending } from "@/components/forms/parts/form-context-state";
import { OperationFields } from "@/components/forms/parts/operation-fields";
import { OperationSummary } from "@/components/forms/parts/operation-summary";
import { RecoverableForm } from "@/components/forms/parts/recoverable-form";
import { useMasterData } from "@/components/providers/master-data-provider";
import { useSessionUserId } from "@/components/providers/session-user-provider";
import { Button } from "@/components/ui/button";
import { FieldDescription, FieldError, FieldGroup, FieldSet } from "@/components/ui/field";
import { useFactoryOperationForm } from "@/hooks/use-factory-operation-form";
import { sectionConfig } from "@/lib/factory/data";
import { formatFactoryCode } from "@/lib/factory/factory-codes";
import type { FactoryDraft } from "@/lib/factory/factory-operations";
import { createFactoryFormContext } from "@/lib/factory/form-context";
import { useBlockFormContext } from "@/queries/purchases/use-block-form-context";
import type { FactoryFormInput } from "@/types/factory-form";
import type { FactoryFormContext } from "@/types/factory-form-context";

interface BlockPurchaseEditFormProps
  extends Omit<FactoryFormInput, "records" | "section" | "initialDraft"> {
  initialDraft: FactoryDraft;
}

/** The edit form reads the block, the receipt line that measured it and its derived status. */
export function BlockPurchaseEditForm({
  initialDraft,
  onCancel,
  onSave,
}: BlockPurchaseEditFormProps) {
  const userId = useSessionUserId();
  const read = useBlockFormContext(userId, initialDraft.id);
  if (!read.data) {
    return (
      <FormContextPending
        backLabel={`Back to ${sectionConfig.blocks.label.toLowerCase()}`}
        error={read.error}
        heading={`Edit ${sectionConfig.blocks.singular.toLowerCase()}`}
        onCancel={onCancel}
      />
    );
  }
  return (
    <BlockPurchaseEditFields
      context={createFactoryFormContext(read.data)}
      initialDraft={initialDraft}
      onCancel={onCancel}
      onSave={onSave}
    />
  );
}

function BlockPurchaseEditFields({
  context,
  initialDraft,
  onCancel,
  onSave,
}: BlockPurchaseEditFormProps & { context: FactoryFormContext }) {
  const { data: master } = useMasterData();
  const { draft, error, fields, role, submit, submitting, updateNotes, updateValue } =
    useFactoryOperationForm({
      context,
      initialDraft,
      master,
      onCancel,
      onSave,
      section: "blocks",
    });
  const config = sectionConfig.blocks;
  return (
    <div className="erp-preview-form mx-auto flex w-full max-w-6xl flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Button
            aria-label={`Back to ${config.label.toLowerCase()}`}
            onClick={onCancel}
            size="icon-sm"
            type="button"
            variant="ghost"
          >
            <ArrowLeftIcon />
          </Button>
          <h1 className="font-heading font-semibold text-3xl tracking-tight">
            Edit {config.singular.toLowerCase()}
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
          <FieldSet aria-label={config.singular}>
            {Boolean(initialDraft.purchaseId) && (
              <FieldDescription>
                Part of {formatFactoryCode(initialDraft.purchaseId ?? "")}. Shared purchase details
                and notes apply to every block in this batch; billed quantity and price apply only
                to this block.
              </FieldDescription>
            )}
            <FieldGroup className="grid gap-5 sm:grid-cols-2">
              <OperationFields
                draft={draft}
                fields={fields}
                initialDraft={initialDraft}
                master={master}
                onChange={updateValue}
                records={context.records}
                section="blocks"
              />
            </FieldGroup>
          </FieldSet>
          <NotesField id="factory-notes" onChange={updateNotes} value={draft.values.notes ?? ""} />
          {error !== null && <FieldError role="alert">{error}</FieldError>}
          <div className="erp-form-footer flex flex-wrap justify-end gap-2">
            <div className="erp-form-actions flex items-center gap-2">
              <DraftCancelButton onCancel={onCancel} />
              <Button disabled={submitting} type="submit">
                <CheckIcon data-icon="inline-start" />
                Save changes
              </Button>
            </div>
          </div>
        </FieldGroup>
        <OperationSummary draft={draft} records={context.records} role={role} section="blocks" />
      </RecoverableForm>
    </div>
  );
}
