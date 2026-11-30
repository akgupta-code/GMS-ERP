"use client";

import { ArrowLeftIcon, CheckIcon } from "lucide-react";
import { DraftCancelButton } from "@/components/forms/fields/draft-cancel-button";
import { NotesField } from "@/components/forms/fields/notes-field";
import { FormContextPending } from "@/components/forms/parts/form-context-state";
import { OperationFields } from "@/components/forms/parts/operation-fields";
import { OperationSummary } from "@/components/forms/parts/operation-summary";
import { RecoverableForm } from "@/components/forms/parts/recoverable-form";
import { useMasterData } from "@/components/providers/master-data-provider";
import { useRole } from "@/components/providers/role-provider";
import { useSessionUserId } from "@/components/providers/session-user-provider";
import { Button } from "@/components/ui/button";
import { FieldError, FieldGroup, FieldSet } from "@/components/ui/field";
import { useFactoryOperationForm } from "@/hooks/use-factory-operation-form";
import { sectionConfig } from "@/lib/factory/data";
import { formatFactoryCode } from "@/lib/factory/factory-codes";
import { createFactoryFormContext } from "@/lib/factory/form-context";
import { getSectionActionLabel } from "@/lib/shell/access";
import { useSlabFormContext } from "@/queries/slabs/use-slab-form-context";
import type { FactoryFormInput } from "@/types/factory-form";
import type { FactoryFormContext } from "@/types/factory-form-context";

interface SlabEditFormProps extends Omit<FactoryFormInput, "records" | "section"> {}

/** A slab is only edited: the form always opens with the saved slab's draft. */
export function SlabEditForm({ initialDraft, onCancel, onSave }: SlabEditFormProps) {
  const userId = useSessionUserId();
  const { role } = useRole();
  const read = useSlabFormContext(userId, initialDraft?.id ?? null);
  if (!(read.data && initialDraft)) {
    return (
      <FormContextPending
        backLabel={`Back to ${sectionConfig.slabs.label.toLowerCase()}`}
        error={read.error}
        heading={
          initialDraft
            ? `Edit ${sectionConfig.slabs.singular.toLowerCase()}`
            : getSectionActionLabel(role, "slabs")
        }
        onCancel={onCancel}
      />
    );
  }
  return (
    <SlabEditFormBody
      context={createFactoryFormContext(read.data)}
      initialDraft={initialDraft}
      onCancel={onCancel}
      onSave={onSave}
    />
  );
}

interface SlabEditFormBodyProps {
  context: FactoryFormContext;
  initialDraft: NonNullable<FactoryFormInput["initialDraft"]>;
  onCancel: () => void;
  onSave: FactoryFormInput["onSave"];
}

function SlabEditFormBody({ context, initialDraft, onCancel, onSave }: SlabEditFormBodyProps) {
  const { data: master } = useMasterData();
  const { records } = context;
  const { draft, error, fields, role, submit, updateNotes, updateValue } = useFactoryOperationForm({
    context,
    initialDraft,
    master,
    onCancel,
    onSave,
    section: "slabs",
  });
  return (
    <div className="erp-preview-form mx-auto flex w-full max-w-6xl flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Button
            aria-label={`Back to ${sectionConfig.slabs.label.toLowerCase()}`}
            onClick={onCancel}
            size="icon-sm"
            type="button"
            variant="ghost"
          >
            <ArrowLeftIcon />
          </Button>
          <h1 className="font-heading font-semibold text-3xl tracking-tight">
            {initialDraft
              ? `Edit ${sectionConfig.slabs.singular.toLowerCase()}`
              : getSectionActionLabel(role, "slabs")}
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
          <FieldSet aria-label={sectionConfig.slabs.singular}>
            <FieldGroup className="grid gap-5 sm:grid-cols-2">
              <OperationFields
                draft={draft}
                fields={fields}
                initialDraft={initialDraft}
                master={master}
                onChange={updateValue}
                records={records}
                section="slabs"
              />
            </FieldGroup>
          </FieldSet>
          <NotesField id="factory-notes" onChange={updateNotes} value={draft.values.notes ?? ""} />
          {error !== null && <FieldError role="alert">{error}</FieldError>}
          <div className="erp-form-footer flex flex-wrap justify-end gap-2">
            <div className="erp-form-actions flex items-center gap-2">
              <DraftCancelButton onCancel={onCancel} />
              <Button type="submit">
                <CheckIcon data-icon="inline-start" />
                {initialDraft ? "Save changes" : "Save slab"}
              </Button>
            </div>
          </div>
        </FieldGroup>
        <OperationSummary draft={draft} records={records} role={role} section="slabs" />
      </RecoverableForm>
    </div>
  );
}
