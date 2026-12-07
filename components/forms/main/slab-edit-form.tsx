"use client";

import { ArrowLeftIcon, CheckIcon } from "lucide-react";
import { DraftCancelButton } from "@/components/forms/fields/draft-cancel-button";
import { NotesField } from "@/components/forms/fields/notes-field";
import { FormContextPending } from "@/components/forms/parts/form-context-state";
import { OperationFields } from "@/components/forms/parts/operation-fields";
import { OperationSummary } from "@/components/forms/parts/operation-summary";
import { RecoverableForm } from "@/components/forms/parts/recoverable-form";
import { useRole } from "@/components/providers/role-provider";
import { Button } from "@/components/ui/button";
import { FieldError, FieldGroup, FieldSet } from "@/components/ui/field";
import { useFactoryOperationForm } from "@/hooks/use-factory-operation-form";
import { sectionConfig } from "@/lib/factory/data";
import { formatFactoryCode } from "@/lib/factory/factory-codes";
import { createFactoryFormContext } from "@/lib/factory/form-context";
import { draftText } from "@/lib/factory/write-payloads";
import { getSectionActionLabel } from "@/lib/shell/access";
import type { FactoryFormInput } from "@/types/factory-form";
import type { FactoryFormContext, FactoryFormContextInput } from "@/types/factory-form-context";

interface SlabEditFormProps extends Omit<FactoryFormInput, "records" | "section"> {
  /** The slab's source job and piece, once the route's read has landed; absent while it loads. */
  data?: FactoryFormContextInput;
  /** Whether the form edits a saved slab. Set by the route, so a loading edit still reads as one. */
  editing: boolean;
  /** The failed read; the form shows its reason in place of the form. */
  error: Error | null;
}

/** A slab is only edited: the form opens with the saved slab's draft, under the route's overlay. */
export function SlabEditForm({
  data,
  editing,
  error,
  initialDraft,
  onCancel,
  onSave,
}: SlabEditFormProps) {
  const { role } = useRole();
  if (error !== null) {
    return (
      <FormContextPending
        backLabel={`Back to ${sectionConfig.slabs.label.toLowerCase()}`}
        error={error}
        heading={
          editing
            ? `Edit ${sectionConfig.slabs.singular.toLowerCase()}`
            : getSectionActionLabel(role, "slabs")
        }
        onCancel={onCancel}
      />
    );
  }
  return (
    <SlabEditFormBody
      context={createFactoryFormContext(data ?? {})}
      editing={editing}
      initialDraft={initialDraft}
      onCancel={onCancel}
      onSave={onSave}
    />
  );
}

interface SlabEditFormBodyProps {
  context: FactoryFormContext;
  editing: boolean;
  initialDraft: FactoryFormInput["initialDraft"];
  onCancel: () => void;
  onSave: FactoryFormInput["onSave"];
}

function SlabEditFormBody({
  context,
  editing,
  initialDraft,
  onCancel,
  onSave,
}: SlabEditFormBodyProps) {
  const { records } = context;
  const { draft, error, fields, master, role, submit, submitting, updateNotes, updateValue } =
    useFactoryOperationForm({
      context,
      initialDraft,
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
            {editing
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
          <NotesField
            id="factory-notes"
            onChange={updateNotes}
            value={draftText(draft.values, "notes")}
          />
          {error !== null && <FieldError role="alert">{error}</FieldError>}
          <div className="erp-form-footer flex flex-wrap justify-end gap-2">
            <div className="erp-form-actions flex items-center gap-2">
              <DraftCancelButton onCancel={onCancel} />
              <Button disabled={submitting} type="submit">
                <CheckIcon data-icon="inline-start" />
                {editing ? "Save changes" : "Save slab"}
              </Button>
            </div>
          </div>
        </FieldGroup>
        <OperationSummary
          draft={draft}
          master={master}
          records={records}
          role={role}
          section="slabs"
        />
      </RecoverableForm>
    </div>
  );
}
