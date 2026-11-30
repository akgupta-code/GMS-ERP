"use client";

import { ArrowLeftIcon, CheckIcon } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { AsyncOptionCombobox } from "@/components/forms/fields/async-option-combobox";
import { DraftCancelButton } from "@/components/forms/fields/draft-cancel-button";
import { NotesField } from "@/components/forms/fields/notes-field";
import { DressingCuts } from "@/components/forms/parts/dressing-cuts";
import { DressingPieces } from "@/components/forms/parts/dressing-pieces";
import { DressingReference } from "@/components/forms/parts/dressing-reference";
import { FormContextPending } from "@/components/forms/parts/form-context-state";
import {
  OperationFields,
  type OperationSourceInput,
} from "@/components/forms/parts/operation-fields";
import { OperationSummary } from "@/components/forms/parts/operation-summary";
import { RecoverableForm } from "@/components/forms/parts/recoverable-form";
import { useRole } from "@/components/providers/role-provider";
import { useSessionUserId } from "@/components/providers/session-user-provider";
import { Button } from "@/components/ui/button";
import { FieldDescription, FieldError, FieldGroup, FieldSet } from "@/components/ui/field";
import { useFactoryOperationForm } from "@/hooks/use-factory-operation-form";
import { useFormHeadingFocus } from "@/hooks/use-form-heading-focus";
import { sectionConfig } from "@/lib/factory/data";
import { withDressingSource } from "@/lib/factory/dressing";
import { formatFactoryCode } from "@/lib/factory/factory-codes";
import { createFactoryFormContext, formRecords } from "@/lib/factory/form-context";
import { getSectionActionLabel } from "@/lib/shell/access";
import { useDressingCandidateDetail } from "@/queries/dressing/use-dressing-candidate-detail";
import { useDressingCandidates } from "@/queries/dressing/use-dressing-candidates";
import { useDressingFormContext } from "@/queries/dressing/use-dressing-form-context";
import type { DressingCandidate, DressingCandidateDetail } from "@/types/dressing";
import type { FactoryFormInput } from "@/types/factory-form";
import type { FactoryFormContextInput } from "@/types/factory-form-context";
import { errorMessage } from "@/utils/error-message";

interface DressingFormProps extends Omit<FactoryFormInput, "records" | "section"> {}

const candidateOption = (code: string): DressingCandidate => ({
  code,
  kind: code.includes("/") ? "piece" : "block",
});
const candidateLabel = (option: DressingCandidate) => formatFactoryCode(option.code);
const candidateValue = (option: DressingCandidate) => option.code;
const renderCandidate = (option: DressingCandidate) => formatFactoryCode(option.code);

export function DressingForm({ initialDraft, onCancel, onSave }: DressingFormProps) {
  const userId = useSessionUserId();
  const { role } = useRole();
  const read = useDressingFormContext(userId, initialDraft?.id ?? null);
  // Both reads start at mount: the picker's first page tells the source control whether any record
  // is eligible, and the context carries the next reference a create paints without.
  const candidates = useDressingCandidates(userId, initialDraft === undefined);
  const heading = initialDraft
    ? `Edit ${sectionConfig.pieces.singular.toLowerCase()}`
    : getSectionActionLabel(role, "pieces");
  if (read.error !== null) {
    return (
      <FormContextPending
        backLabel={`Back to ${sectionConfig.pieces.label.toLowerCase()}`}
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
        backLabel={`Back to ${sectionConfig.pieces.label.toLowerCase()}`}
        error={null}
        heading={heading}
        onCancel={onCancel}
      />
    );
  }
  if (candidates.error !== null) {
    return (
      <FormContextPending
        backLabel={`Back to ${sectionConfig.pieces.label.toLowerCase()}`}
        error={candidates.error}
        heading={heading}
        onCancel={onCancel}
      />
    );
  }
  return (
    <DressingFormBody
      candidates={candidates}
      data={read.data}
      initialDraft={initialDraft}
      onCancel={onCancel}
      onSave={onSave}
    />
  );
}

interface DressingFormBodyProps {
  candidates: ReturnType<typeof useDressingCandidates>;
  /** A create paints before its read lands; an edit always has it. */
  data?: FactoryFormContextInput;
  initialDraft?: FactoryFormInput["initialDraft"];
  onCancel: () => void;
  onSave: FactoryFormInput["onSave"];
}

function DressingFormBody({
  candidates,
  data,
  initialDraft,
  onCancel,
  onSave,
}: DressingFormBodyProps) {
  const userId = useSessionUserId();
  // The picker's resolved value. A pick stays pending until its own rows arrive, so the draft is
  // never rebuilt against rows it does not carry.
  const [picked, setPicked] = useState<string | null>(null);
  const [sourceCode, setSourceCode] = useState<string | null>(initialDraft?.values.block ?? null);
  const detail = useDressingCandidateDetail(userId, initialDraft === undefined ? sourceCode : null);
  // The last source whose rows arrived stays in hand while the next one loads, so the dims and
  // piece numbering never fall back to an empty source between picks.
  const [resolved, setResolved] = useState<DressingCandidateDetail | null>(null);
  useEffect(() => {
    if (detail.data && detail.data.code === sourceCode) {
      setResolved(detail.data);
    }
  }, [detail.data, sourceCode]);
  const context = useMemo(() => {
    const source = resolved === null ? undefined : resolved.context;
    const writeIds = source?.writeIds ?? data?.writeIds;
    return createFactoryFormContext({
      ...(data?.edit === undefined ? {} : { edit: data.edit }),
      ...(data?.nextReference === undefined ? {} : { nextReference: data.nextReference }),
      records: source?.records ?? data?.records,
      ...(writeIds === undefined ? {} : { writeIds }),
    });
  }, [data, resolved]);
  const form = useFactoryOperationForm({
    // A create can resume a draft saved before its reference landed, so a blank id fills when the
    // read arrives; the hook keeps any id a draft already has.
    awaitingReference: initialDraft === undefined,
    context,
    initialDraft,
    onCancel,
    onSave,
    section: "pieces",
  });
  const { draft, master, update, updateValue } = form;
  // A recovered draft may name a source the form did not read; its rows resolve the dimensions.
  useEffect(() => {
    if (picked === null && draft.values.block !== sourceCode) {
      setSourceCode(draft.values.block || null);
    }
  }, [draft.values.block, picked, sourceCode]);
  // A pick that has its own rows replaces the draft's source, exactly as the old list did on pick.
  useEffect(() => {
    const source = detail.data;
    if (picked === null || source === undefined || source.code !== picked) {
      return;
    }
    update(withDressingSource(draft, picked, formRecords(source.context.records)));
    setPicked(null);
  }, [detail.data, draft, picked, update]);
  // A pick whose rows cannot be read returns the control to the source the draft still holds.
  useEffect(() => {
    if (picked !== null && detail.error !== null) {
      setPicked(null);
      setSourceCode(draft.values.block || null);
    }
  }, [detail.error, draft.values.block, picked]);
  const chooseSource = useCallback(
    (code: string | null) => {
      if (code === null || code === draft.values.block) {
        return;
      }
      setPicked(code);
      setSourceCode(code);
    },
    [draft.values.block]
  );
  const renderSourceInput = useCallback(
    ({ field, id, value }: OperationSourceInput) => (
      <>
        <AsyncOptionCombobox
          aria-label={field.label}
          disabled={candidates.total === 0}
          emptyText="No eligible source records. Complete the previous factory stage first."
          fetcher={candidates.fetcher}
          getOptionLabel={candidateLabel}
          getOptionValue={candidateValue}
          id={id}
          onChange={chooseSource}
          placeholder="Select…"
          queryKey={candidates.queryKey}
          renderOption={renderCandidate}
          selected={(picked ?? value) ? [candidateOption(picked ?? value)] : []}
          value={picked ?? value}
        />
        {candidates.total === 0 && (
          <FieldDescription>
            No eligible source records. Complete the previous factory stage first.
          </FieldDescription>
        )}
      </>
    ),
    [candidates.fetcher, candidates.queryKey, candidates.total, chooseSource, picked]
  );
  const headingRef = useFormHeadingFocus();
  const { records } = context;
  // A create's eligible sources are the picker's first page, not the rows its own read returned;
  // the total is unknown while that page loads, so Save stays open until it is known to be none.
  // An edit reads no candidates and keeps the sources its own rows carry.
  const hasEligibleSource = initialDraft !== undefined || candidates.total !== 0;

  return (
    <div className="erp-preview-form mx-auto flex w-full max-w-6xl flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Button
            aria-label={`Back to ${sectionConfig.pieces.label.toLowerCase()}`}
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
              ? `Edit ${sectionConfig.pieces.singular.toLowerCase()}`
              : getSectionActionLabel(form.role, "pieces")}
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
        onSubmit={form.submit}
      >
        <FieldGroup>
          <FieldSet aria-label={sectionConfig.pieces.singular}>
            <FieldGroup className="grid gap-5 sm:grid-cols-2">
              <OperationFields
                draft={draft}
                fields={form.fields}
                initialDraft={initialDraft}
                master={master}
                onChange={updateValue}
                records={records}
                renderSourceInput={renderSourceInput}
                section="pieces"
              />
            </FieldGroup>
          </FieldSet>
          <DressingReference
            draft={draft}
            loading={
              picked !== null ||
              (initialDraft === undefined && sourceCode !== null && detail.isPending)
            }
            records={records}
          />
          <DressingCuts draft={draft} onChange={form.updateCuts} records={records} />
          <DressingPieces
            draft={draft}
            onAdd={form.addLine}
            onChange={updateValue}
            onRemove={form.removeLine}
            records={records}
          />
          <NotesField
            id="factory-notes"
            onChange={form.updateNotes}
            value={draft.values.notes ?? ""}
          />
          {detail.error !== null && (
            <FieldError role="alert">
              {errorMessage(detail.error, "The dressing source could not be loaded.")}
            </FieldError>
          )}
          {form.error !== null && <FieldError role="alert">{form.error}</FieldError>}
          {!hasEligibleSource && (
            <FieldDescription role="status">
              No blocks or pieces available for dressing.
            </FieldDescription>
          )}
          <div className="erp-form-footer flex flex-wrap justify-end gap-2">
            <div className="erp-form-actions flex items-center gap-2">
              <DraftCancelButton onCancel={onCancel} />
              <Button
                disabled={form.submitting || !hasEligibleSource || draft.id.trim() === ""}
                type="submit"
              >
                <CheckIcon data-icon="inline-start" />
                {initialDraft ? "Save changes" : "Save dressing"}
              </Button>
            </div>
          </div>
        </FieldGroup>
        <OperationSummary
          draft={draft}
          master={master}
          records={records}
          role={form.role}
          section="pieces"
        />
      </RecoverableForm>
    </div>
  );
}
