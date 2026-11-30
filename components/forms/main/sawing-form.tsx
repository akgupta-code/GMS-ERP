"use client";

import { ArrowLeftIcon, CheckIcon } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { AsyncOptionCombobox } from "@/components/forms/fields/async-option-combobox";
import { DraftCancelButton } from "@/components/forms/fields/draft-cancel-button";
import { NotesField } from "@/components/forms/fields/notes-field";
import { FormContextPending } from "@/components/forms/parts/form-context-state";
import {
  OperationFields,
  type OperationSourceInput,
} from "@/components/forms/parts/operation-fields";
import { OperationSummary } from "@/components/forms/parts/operation-summary";
import { RecoverableForm } from "@/components/forms/parts/recoverable-form";
import { SawingRanges } from "@/components/forms/parts/sawing-ranges";
import { useMasterData } from "@/components/providers/master-data-provider";
import { useRole } from "@/components/providers/role-provider";
import { useSessionUserId } from "@/components/providers/session-user-provider";
import { Button } from "@/components/ui/button";
import { FieldDescription, FieldError, FieldGroup, FieldSet } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import { useFactoryOperationForm } from "@/hooks/use-factory-operation-form";
import { useFormHeadingFocus } from "@/hooks/use-form-heading-focus";
import { sectionConfig } from "@/lib/factory/data";
import { formatFactoryCode } from "@/lib/factory/factory-codes";
import { type FactoryRecords, getSawingTotals } from "@/lib/factory/factory-operations";
import { createFactoryFormContext, formRecords } from "@/lib/factory/form-context";
import { withSawingSource } from "@/lib/factory/sawing";
import { getSectionActionLabel } from "@/lib/shell/access";
import { useSawingFormContext } from "@/queries/sawing/use-sawing-form-context";
import { useSawingPieceCandidates } from "@/queries/sawing/use-sawing-piece-candidates";
import { useSawingPieceSource } from "@/queries/sawing/use-sawing-piece-source";
import type { FactoryFormInput } from "@/types/factory-form";
import type { FactoryFormContextInput } from "@/types/factory-form-context";
import type { SawingPieceCandidate, SawingPieceSource } from "@/types/sawing";
import { errorMessage } from "@/utils/error-message";

interface SawingFormProps extends Omit<FactoryFormInput, "records" | "section"> {}

/** What the closed picker shows and what one page's rows can be narrowed to. */
type SawingPieceOption = Pick<SawingPieceCandidate, "code">;

const candidateOption = (code: string): SawingPieceOption => ({ code });
const candidateLabel = (option: SawingPieceOption) => formatFactoryCode(option.code);
const candidateValue = (option: SawingPieceOption) => option.code;
const renderCandidate = (option: SawingPieceOption) => formatFactoryCode(option.code);

/**
 * The edit's own rows plus the picked piece's rows, by id: the edit keeps its job (its slabs and
 * locks) while the picked piece's block supplies the new measurement.
 */
function withPickedPiece(rows: FactoryRecords, picked: FactoryRecords): FactoryRecords {
  const merge = (section: "pieces" | "sawing") => [
    ...new Map(
      [...rows[section], ...picked[section]].map((record) => [record.id, record])
    ).values(),
  ];
  return { ...rows, pieces: merge("pieces"), sawing: merge("sawing") };
}

export function SawingForm({ initialDraft, onCancel, onSave }: SawingFormProps) {
  const userId = useSessionUserId();
  const { role } = useRole();
  const read = useSawingFormContext(userId, initialDraft?.id ?? null);
  // Both reads start at mount: the picker's first page tells the piece control whether any record
  // is eligible, and the context carries the next reference a create paints without.
  const candidates = useSawingPieceCandidates(userId, initialDraft === undefined);
  const heading = initialDraft
    ? `Edit ${sectionConfig.sawing.singular.toLowerCase()}`
    : getSectionActionLabel(role, "sawing");
  if (read.error !== null) {
    return (
      <FormContextPending
        backLabel={`Back to ${sectionConfig.sawing.label.toLowerCase()}`}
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
        backLabel={`Back to ${sectionConfig.sawing.label.toLowerCase()}`}
        error={null}
        heading={heading}
        onCancel={onCancel}
      />
    );
  }
  if (candidates.error !== null) {
    return (
      <FormContextPending
        backLabel={`Back to ${sectionConfig.sawing.label.toLowerCase()}`}
        error={candidates.error}
        heading={heading}
        onCancel={onCancel}
      />
    );
  }
  return (
    <SawingFormBody
      candidates={candidates}
      data={read.data}
      initialDraft={initialDraft}
      onCancel={onCancel}
      onSave={onSave}
    />
  );
}

interface SawingFormBodyProps {
  candidates: ReturnType<typeof useSawingPieceCandidates>;
  /** A create paints before its read lands; an edit always has it. */
  data?: FactoryFormContextInput;
  initialDraft?: FactoryFormInput["initialDraft"];
  onCancel: () => void;
  onSave: FactoryFormInput["onSave"];
}

function SawingFormBody({ candidates, data, initialDraft, onCancel, onSave }: SawingFormBodyProps) {
  const userId = useSessionUserId();
  const { data: master } = useMasterData();
  // The picker's resolved value. A pick stays pending until its own rows arrive, so the draft is
  // never rebuilt against rows it does not carry.
  const [picked, setPicked] = useState<string | null>(null);
  const [sourceCode, setSourceCode] = useState<string | null>(initialDraft?.values.piece ?? null);
  const source = useSawingPieceSource(userId, initialDraft === undefined ? sourceCode : picked);
  // The last source whose rows arrived stays in hand while the next one loads, so the dimensions
  // and totals never fall back to an empty source between picks.
  const [resolved, setResolved] = useState<SawingPieceSource | null>(null);
  useEffect(() => {
    if (source.data && source.data.code === (initialDraft === undefined ? sourceCode : picked)) {
      setResolved(source.data);
    }
  }, [source.data, sourceCode, picked, initialDraft]);
  const context = useMemo(() => {
    const pickedRows = resolved === null ? undefined : formRecords(resolved.context.records);
    let rows = data?.records;
    if (pickedRows !== undefined) {
      rows =
        initialDraft === undefined
          ? pickedRows
          : withPickedPiece(formRecords(data?.records), pickedRows);
    }
    const writeIds = resolved?.context.writeIds ?? data?.writeIds;
    return createFactoryFormContext({
      ...(data?.edit === undefined ? {} : { edit: data.edit }),
      ...(data?.nextReference === undefined ? {} : { nextReference: data.nextReference }),
      records: rows,
      ...(writeIds === undefined ? {} : { writeIds }),
    });
  }, [data, initialDraft, resolved]);
  const form = useFactoryOperationForm({
    // A create can resume a draft saved before its reference landed, so a blank id fills when the
    // read arrives; the hook keeps any id a draft already has.
    awaitingReference: initialDraft === undefined,
    context,
    initialDraft,
    master,
    onCancel,
    onSave,
    section: "sawing",
  });
  const { draft, update, updateNotes, updateValue } = form;
  const { records } = context;
  // A recovered draft may name a piece the form did not read; its rows resolve the measurement.
  useEffect(() => {
    if (picked === null && draft.values.piece !== sourceCode) {
      setSourceCode(draft.values.piece || null);
    }
  }, [draft.values.piece, picked, sourceCode]);
  // A pick that has its own rows replaces the draft's source, exactly as the old list did.
  useEffect(() => {
    const pickedSource = source.data;
    if (picked === null || pickedSource === undefined || pickedSource.code !== picked) {
      return;
    }
    update(withSawingSource(draft, picked, formRecords(pickedSource.context.records)));
    setPicked(null);
  }, [source.data, draft, picked, update]);
  // A pick whose rows cannot be read returns the control to the piece the draft still holds.
  useEffect(() => {
    if (picked !== null && source.error !== null) {
      setPicked(null);
      setSourceCode(draft.values.piece || null);
    }
  }, [source.error, draft.values.piece, picked]);
  const chooseSource = useCallback(
    (code: string | null) => {
      if (code === null || code === draft.values.piece) {
        return;
      }
      setPicked(code);
      setSourceCode(code);
    },
    [draft.values.piece]
  );
  const renderSourceInput = useCallback(
    ({ field, id, value }: OperationSourceInput) => (
      <>
        <div className="flex items-center gap-2">
          <AsyncOptionCombobox<SawingPieceOption>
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
          {picked !== null && (
            <Spinner aria-label="Loading dressed piece" className="size-3 shrink-0" />
          )}
        </div>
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
  return (
    <div className="erp-preview-form mx-auto flex w-full max-w-6xl flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Button
            aria-label={`Back to ${sectionConfig.sawing.label.toLowerCase()}`}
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
              ? `Edit ${sectionConfig.sawing.singular.toLowerCase()}`
              : getSectionActionLabel(form.role, "sawing")}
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
          <FieldSet aria-label={sectionConfig.sawing.singular}>
            <FieldGroup className="grid gap-5 sm:grid-cols-2">
              <OperationFields
                draft={draft}
                fields={form.fields.filter(
                  (field) => !["length", "width", "count"].includes(field.key)
                )}
                initialDraft={initialDraft}
                master={master}
                onChange={updateValue}
                records={records}
                renderSourceInput={renderSourceInput}
                section="sawing"
              />
            </FieldGroup>
          </FieldSet>
          <SawingRanges
            draft={draft}
            idealOutput={getSawingTotals(draft, records, master).ideal}
            onChange={update}
          />
          <NotesField id="factory-notes" onChange={updateNotes} value={draft.values.notes ?? ""} />
          {source.error !== null && (
            <FieldError role="alert">
              {errorMessage(source.error, "The dressed piece could not be loaded.")}
            </FieldError>
          )}
          {form.error !== null && <FieldError role="alert">{form.error}</FieldError>}
          <div className="erp-form-footer flex flex-wrap justify-end gap-2">
            <div className="erp-form-actions flex items-center gap-2">
              <DraftCancelButton onCancel={onCancel} />
              <Button disabled={draft.id.trim() === ""} type="submit">
                <CheckIcon data-icon="inline-start" />
                {initialDraft ? "Save changes" : "Save sawing job"}
              </Button>
            </div>
          </div>
        </FieldGroup>
        <OperationSummary draft={draft} records={records} role={form.role} section="sawing" />
      </RecoverableForm>
    </div>
  );
}
