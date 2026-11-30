"use client";

import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeftIcon, CheckIcon } from "lucide-react";
import { useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { AsyncOptionCombobox } from "@/components/forms/fields/async-option-combobox";
import { DraftCancelButton } from "@/components/forms/fields/draft-cancel-button";
import { NotesField } from "@/components/forms/fields/notes-field";
import type { SlabPiecePickerProps } from "@/components/forms/fields/slab-selection";
import { OperationFields } from "@/components/forms/parts/operation-fields";
import { OperationSummary } from "@/components/forms/parts/operation-summary";
import { ProcessingConsumables } from "@/components/forms/parts/processing-consumables";
import { ProcessingScrapOutcomes } from "@/components/forms/parts/processing-scrap-outcomes";
import { RecoverableForm } from "@/components/forms/parts/recoverable-form";
import { SlabRecordSelection } from "@/components/forms/parts/slab-record-selection";
import { FormDraftContext } from "@/components/providers/form-draft-provider";
import { useMasterData } from "@/components/providers/master-data-provider";
import { useSessionUserId } from "@/components/providers/session-user-provider";
import { DataAreaError } from "@/components/shared/data-area-error";
import { Button } from "@/components/ui/button";
import { FieldError, FieldGroup, FieldSet } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import { PROCESSING_STAGES } from "@/constants/consumables";
import type { ProcessingFormData } from "@/fetchers/processing-form";
import { useFactoryOperationForm } from "@/hooks/use-factory-operation-form";
import { useFormHeadingFocus } from "@/hooks/use-form-heading-focus";
import type { FactoryRecord } from "@/lib/factory/data";
import { sectionConfig } from "@/lib/factory/data";
import { formatFactoryCode } from "@/lib/factory/factory-codes";
import type { FactoryDraft } from "@/lib/factory/factory-operations";
import { createFactoryFormContext } from "@/lib/factory/form-context";
import { getSlabPieceCode, getSlabSerial } from "@/lib/factory/slab-quick-selection";
import { processedSlabIds } from "@/lib/factory/slab-scrap";
import { getSectionActionLabel } from "@/lib/shell/access";
import { processingKeys } from "@/queries/processing/keys";
import { useProcessingCandidates } from "@/queries/processing/use-processing-candidates";
import { useProcessingForm } from "@/queries/processing/use-processing-form";
import {
  useProcessingPieceSlabs,
  useProcessingSeedSlabs,
} from "@/queries/processing/use-processing-piece-slabs";
import type { ProcessingCandidateOption } from "@/types/processing";
import type { ProcessingStart } from "@/types/production-reports";
import { errorMessage } from "@/utils/error-message";

const SLAB_CODE_PATTERN = /^(.+)-S\d+$/;
const SLAB_JOB_PATTERN = /^SAW-(\d+)$/;

/** The piece a slab id names (`QAT13-40-26/1-S4` is piece `QAT13-40-26/1`), from the code alone. */
function slabPieceOf(id: string): string | null {
  return id.match(SLAB_CODE_PATTERN)?.[1] ?? null;
}

function mergeSlabRows(...groups: FactoryRecord[][]): FactoryRecord[] {
  const byId = new Map<string, FactoryRecord>();
  for (const rows of groups) {
    for (const row of rows) {
      if (!byId.has(row.id)) byId.set(row.id, row);
    }
  }
  return [...byId.values()];
}

/**
 * The mapper's order (newest sawing job first, then the serial), so the summary lists pieces as
 * the whole-queue read did even though a later piece's rows arrive after the first one's.
 */
function orderSlabRows(rows: FactoryRecord[]): FactoryRecord[] {
  const order = (row: FactoryRecord) =>
    [Number(row.related.match(SLAB_JOB_PATTERN)?.[1] ?? 0), getSlabSerial(row.id) ?? 0] as const;
  return rows.toSorted((left, right) => {
    const [leftJob, leftSerial] = order(left);
    const [rightJob, rightSerial] = order(right);
    return rightJob - leftJob || leftSerial - rightSerial;
  });
}

/**
 * The pieces a draft or a processing shortcut names that the form's own read does not carry, so
 * the saved selection and its processed area are read before the draft starts.
 */
function namedPieceRows(
  rows: FactoryRecord[] | undefined,
  selectionDraft: FactoryDraft | undefined,
  startingProcess: ProcessingStart | undefined
): string[] {
  const carried = new Set((rows ?? []).map(getSlabPieceCode));
  const named = new Set<string>();
  for (const id of selectionDraft?.selectedIds ?? startingProcess?.selectedIds ?? []) {
    const piece = slabPieceOf(id);
    if (piece !== null && !carried.has(piece)) named.add(piece);
  }
  return [...named];
}

/** The piece of the first selected slab in the mapper's order, which the picker opens on. */
function firstSelectedPiece(rows: FactoryRecord[], selectedIds: readonly string[]): string | null {
  if (selectedIds.length === 0) return null;
  const selected = new Set(selectedIds);
  const row = orderSlabRows(rows).find((slab) => selected.has(slab.id));
  return row ? getSlabPieceCode(row) : null;
}

/** A draft shown with `stage` without writing it to the stored draft. */
function adoptStage(draft: FactoryDraft, stage: string): FactoryDraft {
  return draft.values.stage === stage ? draft : { ...draft, values: { ...draft.values, stage } };
}

/** The stage a create's queue starts on, before or without the read naming the default one. */
function initialProcessingStage(
  selectionDraft: FactoryDraft | undefined,
  startingProcess: ProcessingStart | undefined,
  defaultStage: string | undefined
): string {
  return (
    selectionDraft?.values.stage ?? startingProcess?.stage ?? defaultStage ?? PROCESSING_STAGES[0]
  );
}

/** An untouched create's stage follows the read; every other draft owns its stage. */
function followsReadStage(
  startsFresh: boolean,
  stageTouched: boolean,
  defaultStage: string | undefined
): boolean {
  return startsFresh && !stageTouched && defaultStage !== undefined;
}

/** The draft a save writes: the user's stage, or the read's default for an untouched create. */
function submitStageDraft(
  draft: FactoryDraft,
  startsFresh: boolean,
  stageTouched: boolean,
  defaultStage: string | undefined
): FactoryDraft {
  if (!startsFresh || stageTouched || defaultStage === undefined) return draft;
  return adoptStage(draft, defaultStage);
}

/** Whether the queue's stage is already the one the form continues from. */
function stageIsSettled(input: {
  defaultStage: string | undefined;
  followsDefault: boolean;
  queueTotal: number | undefined;
  stage: string;
  stageTouched: boolean;
  startsFresh: boolean;
}): boolean {
  if (!input.startsFresh || input.stageTouched) return true;
  if (input.defaultStage === undefined) return (input.queueTotal ?? 0) > 0;
  return !input.followsDefault || input.stage === input.defaultStage;
}

const pieceOptionLabel = (option: ProcessingCandidateOption) => formatFactoryCode(option.pieceCode);
const pieceOptionValue = (option: ProcessingCandidateOption) => option.pieceCode;

/** The shared slab control keeps no piece of its own; the form's picker owns the choice. */
const NO_PIECE_OPTIONS: { label: string; value: string }[] = [];

interface ProcessingFormProps {
  initialDraft?: FactoryDraft;
  onCancel: () => void;
  onSave: (draft: FactoryDraft, context?: { requestId?: string }) => void | Promise<void>;
  startingProcess?: ProcessingStart;
}

interface ProcessingFormSeedProps extends ProcessingFormProps {
  /** Absent while a create's read is still loading; an edit always has it. */
  data?: ProcessingFormData;
  /** The workspace resumed this draft, whose reference and selection the form keeps. */
  recoveredDraft?: FactoryDraft;
}

interface ProcessingFormBodyProps extends ProcessingFormSeedProps {
  initialRows: FactoryRecord[];
}

/**
 * The saved selection's pieces before the draft starts: the form's own read carries the edited
 * entry's pieces, and a shortcut or a recovered draft may name pieces it does not, so those are
 * read first. The form body mounts once they are, so its draft never starts from a partial set.
 */
function ProcessingFormSeed({
  data,
  initialDraft,
  onCancel,
  onSave,
  recoveredDraft,
  startingProcess,
}: ProcessingFormSeedProps) {
  const userId = useSessionUserId();
  const selectionDraft = recoveredDraft ?? initialDraft;
  const named = useMemo(
    () => namedPieceRows(data?.slabs, selectionDraft, startingProcess),
    [data?.slabs, selectionDraft, startingProcess]
  );
  const seeds = useProcessingSeedSlabs(userId, named);
  const retry = useCallback(async () => {
    await seeds.refetch();
  }, [seeds.refetch]);
  if (seeds.error) {
    return (
      <DataAreaError
        message={errorMessage(seeds.error, "The processing form could not be loaded.")}
        onRetry={retry}
      />
    );
  }
  if (seeds.loading) {
    return null;
  }
  return (
    <ProcessingFormBody
      data={data}
      initialDraft={initialDraft}
      initialRows={mergeSlabRows(
        data?.slabs ?? [],
        seeds.rows.flatMap((seed) => seed.slabs)
      )}
      onCancel={onCancel}
      onSave={onSave}
      recoveredDraft={recoveredDraft}
      startingProcess={startingProcess}
    />
  );
}

interface ProcessingSelection {
  changePiece: (piece: string | null) => void;
  chooseStage: (stage: string) => void;
  entered: boolean;
  knownRows: FactoryRecord[];
  loadError: Error | null;
  /** The slab controls wait for the queue or the chosen piece's rows. */
  loading: boolean;
  piece: string | null;
  queue: ReturnType<typeof useProcessingCandidates>;
  retry: () => Promise<void>;
  /** The picker's own spinner: the queue or the chosen piece's rows are still arriving. */
  rowsLoading: boolean;
  /** The stage the queue is read for; the form derives the stage it continues from the read. */
  stage: string;
}

/**
 * The picker's state for one draft: the stage's queue page, the chosen piece, the rows loaded for
 * it and the rows the summary keeps from earlier pieces. The stage is mirrored from the draft, so
 * a stage change reads the new stage's first page and drops the piece that was shown.
 */
function useProcessingSelection({
  initialRows,
  initialStage,
  selectionDraft,
  startingProcess,
  userId,
}: Pick<ProcessingFormBodyProps, "initialRows" | "startingProcess"> & {
  initialStage: string;
  selectionDraft?: FactoryDraft;
  userId: string;
}): ProcessingSelection {
  const queryClient = useQueryClient();
  const [stage, setStage] = useState(initialStage);
  // A stage change clears the draft's selection, so the opening piece is only derived until then.
  const [stageMoved, setStageMoved] = useState(false);
  const [picked, setPicked] = useState<{ piece: string; stage: string } | null>(null);
  // Earlier pieces stay in the summary while the picker shows another one.
  const [rowsByPiece, setRowsByPiece] = useState<Record<string, FactoryRecord[]>>({});
  const queue = useProcessingCandidates(userId, stage);
  const initialRowsByPiece = useMemo(() => {
    const byPiece = new Map<string, FactoryRecord[]>();
    for (const row of initialRows) {
      const piece = getSlabPieceCode(row);
      const rows = byPiece.get(piece);
      if (rows) {
        rows.push(row);
      } else {
        byPiece.set(piece, [row]);
      }
    }
    return byPiece;
  }, [initialRows]);
  const selectedPiece = useMemo(
    () =>
      stageMoved
        ? null
        : firstSelectedPiece(
            initialRows,
            selectionDraft?.selectedIds ?? startingProcess?.selectedIds ?? []
          ),
    [initialRows, selectionDraft, stageMoved, startingProcess]
  );
  const pageLoading = queue.isLoading || queue.isPlaceholderData;
  // Only a draft's explicit selection opens the picker: a new entry waits for the user's choice.
  const piece = (picked !== null && picked.stage === stage ? picked.piece : null) ?? selectedPiece;
  const rowsQuery = useProcessingPieceSlabs(
    userId,
    piece !== null &&
      initialRowsByPiece.get(piece) === undefined &&
      rowsByPiece[piece] === undefined
      ? piece
      : null
  );
  const response = rowsQuery.data;
  const chosenRows =
    piece === null
      ? undefined
      : (initialRowsByPiece.get(piece) ??
        rowsByPiece[piece] ??
        (response?.piece === piece ? response.slabs : undefined));
  useEffect(() => {
    if (!response) return;
    setRowsByPiece((current) =>
      current[response.piece] === response.slabs
        ? current
        : { ...current, [response.piece]: response.slabs }
    );
  }, [response]);
  const knownRows = useMemo(
    () =>
      orderSlabRows(
        mergeSlabRows(initialRows, Object.values(rowsByPiece).flat(), chosenRows ?? [])
      ),
    [chosenRows, initialRows, rowsByPiece]
  );
  const loadError = queue.error ?? rowsQuery.error;
  const ready = loadError === null && !pageLoading && (piece === null || chosenRows !== undefined);
  const rowsLoading = pageLoading || (piece !== null && chosenRows === undefined);
  // No piece yet: the empty hint belongs to a stage with no eligible slabs, not to one the user
  // has not chosen from, so the selection waits while the queue reports pieces.
  const waitingForPiece = piece === null && queue.total !== 0;
  const loading = rowsLoading || waitingForPiece;
  const [entered, setEntered] = useState(false);
  useEffect(() => {
    if (ready) setEntered(true);
  }, [ready]);
  const retry = useCallback(async () => {
    await Promise.all([
      queryClient.invalidateQueries({
        queryKey: processingKeys.picker(userId),
        refetchType: "all",
      }),
      rowsQuery.refetch(),
    ]);
  }, [queryClient, rowsQuery.refetch, userId]);
  const chooseStage = useCallback((next: string) => {
    setStage(next);
    setStageMoved(true);
  }, []);
  const changePiece = useCallback(
    (value: string | null) => {
      setPicked(value === null ? null : { piece: value, stage });
    },
    [stage]
  );
  return {
    changePiece,
    chooseStage,
    entered,
    knownRows,
    loadError,
    loading,
    piece,
    queue,
    retry,
    rowsLoading,
    stage,
  };
}

function ProcessingFormBody({
  data,
  initialDraft,
  initialRows,
  onCancel,
  onSave,
  recoveredDraft,
  startingProcess,
}: ProcessingFormBodyProps) {
  const userId = useSessionUserId();
  const { data: master } = useMasterData();
  const selectionDraft = recoveredDraft ?? initialDraft;
  const startsFresh = selectionDraft === undefined && startingProcess === undefined;
  const defaultStage = data?.defaultStage;
  const initialStage = initialProcessingStage(selectionDraft, startingProcess, defaultStage);
  const stageTouched = useRef<boolean>(false);
  const userEdited = useRef<boolean>(false);
  // An untouched create follows the read's default stage in the rendered draft; the stored draft
  // only takes it on the first real edit, so opening and cancelling writes nothing.
  const followsDefault = followsReadStage(startsFresh, stageTouched.current, defaultStage);
  const prepareDraftForSubmit = useCallback(
    (next: FactoryDraft) => submitStageDraft(next, startsFresh, stageTouched.current, defaultStage),
    [defaultStage, startsFresh]
  );
  const selection = useProcessingSelection({
    initialRows,
    initialStage,
    selectionDraft,
    startingProcess,
    userId,
  });
  const {
    changePiece,
    chooseStage,
    entered,
    knownRows,
    loadError,
    loading,
    piece,
    queue,
    retry,
    rowsLoading,
    stage,
  } = selection;
  const nextStage = data?.defaultStage ?? startingProcess?.stage;
  const context = useMemo(
    () =>
      createFactoryFormContext({
        edit: data?.edit,
        nextReference: data?.nextReference,
        nextValues: nextStage === undefined ? undefined : { stage: nextStage },
        records: {
          processing: data?.entry ? [data.entry] : [],
          slabs: knownRows,
        },
      }),
    [data, knownRows, nextStage]
  );
  const form = useFactoryOperationForm({
    // A create can autosave before its read lands, leaving a blank id a resumed draft must still
    // fill from the read; an edit keeps its own id.
    awaitingReference: initialDraft === undefined,
    context,
    initialDraft,
    master,
    onCancel,
    onSave,
    prepareDraftForSubmit,
    section: "processing",
    startingProcess,
  });
  const {
    addLine,
    createConsumableLine,
    draft,
    error,
    fields,
    removeLine,
    role,
    submit,
    update,
    updateNotes,
    updateValue,
  } = form;
  const effectiveDraft = followsDefault
    ? adoptStage(draft, defaultStage ?? draft.values.stage)
    : draft;
  // The stage is settled for a draft that owns it, once the user picks one, or when the queue is
  // the read's default stage; a provisional create's queue is settled only if it already proves
  // the server's first choice by having a piece.
  const stageSettled = stageIsSettled({
    defaultStage,
    followsDefault,
    queueTotal: queue.total,
    stage,
    stageTouched: stageTouched.current,
    startsFresh,
  });
  const materializeStage = useCallback(() => {
    userEdited.current = true;
    if (followsDefault && defaultStage !== undefined && draft.values.stage !== defaultStage) {
      updateValue("stage", defaultStage);
    }
  }, [defaultStage, draft.values.stage, followsDefault, updateValue]);
  const changeValue = useCallback(
    (key: string, value: string, label?: string) => {
      if (key === "stage") {
        userEdited.current = true;
        stageTouched.current = true;
        updateValue(key, value);
        chooseStage(value);
        return;
      }
      materializeStage();
      updateValue(key, value, label);
    },
    [chooseStage, materializeStage, updateValue]
  );
  const onChangeNotes = useCallback(
    (event: Parameters<typeof updateNotes>[0]) => {
      materializeStage();
      updateNotes(event);
    },
    [materializeStage, updateNotes]
  );
  const onChangeDraft = useCallback(
    (next: FactoryDraft) => {
      userEdited.current = true;
      update(next);
    },
    [update]
  );
  const onAddLine = useCallback(() => {
    materializeStage();
    addLine();
  }, [addLine, materializeStage]);
  const onRemoveLine = useCallback(
    (event: Parameters<typeof removeLine>[0]) => {
      materializeStage();
      removeLine(event);
    },
    [materializeStage, removeLine]
  );
  const onCreateConsumableLine = useCallback(
    (record: Parameters<typeof createConsumableLine>[0]) => {
      materializeStage();
      createConsumableLine(record);
    },
    [createConsumableLine, materializeStage]
  );
  // A create paints before its read lands, so the queue starts on the first stage; this moves it
  // to the read's default stage once, and corrects a draft an early edit already stored.
  const defaultStageApplied = useRef<boolean>(false);
  useEffect(() => {
    if (!followsDefault || defaultStage === undefined) return;
    if (!defaultStageApplied.current) {
      defaultStageApplied.current = true;
      chooseStage(defaultStage);
    }
    if (userEdited.current && draft.values.stage !== defaultStage) {
      updateValue("stage", defaultStage);
    }
  }, [chooseStage, defaultStage, draft.values.stage, followsDefault, updateValue]);
  const headingRef = useFormHeadingFocus();
  const renderPiecePicker = useCallback(
    ({ id, onChange, value }: SlabPiecePickerProps) => (
      <div className="flex w-full min-w-0 items-center gap-2">
        <AsyncOptionCombobox
          aria-label="Piece"
          // A provisional stage's empty page is not final: keep the picker shut until the queue
          // names a piece (which proves the stage) or the read settles the stage.
          disabled={queue.total === 0 || !stageSettled}
          emptyText="No eligible slabs for this source or stage."
          fetcher={queue.fetcher}
          getOptionLabel={pieceOptionLabel}
          getOptionValue={pieceOptionValue}
          id={id}
          onChange={onChange}
          placeholder="Choose dressed piece…"
          queryKey={queue.queryKey}
          renderOption={pieceOptionLabel}
          selected={value === null ? [] : [{ pieceCode: value }]}
          value={value}
        />
        {rowsLoading ? (
          <Spinner aria-label="Loading slabs" className="size-3 shrink-0 text-muted-foreground" />
        ) : null}
      </div>
    ),
    [queue.fetcher, queue.queryKey, queue.total, rowsLoading, stageSettled]
  );
  const { records } = context;
  if (loadError && !entered && stageSettled) {
    return (
      <DataAreaError
        message={errorMessage(loadError, "The processing form could not be loaded.")}
        onRetry={retry}
      />
    );
  }
  return (
    <div className="erp-preview-form mx-auto flex w-full max-w-6xl flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Button
            aria-label={`Back to ${sectionConfig.processing.label.toLowerCase()}`}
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
              ? `Edit ${sectionConfig.processing.singular.toLowerCase()}`
              : getSectionActionLabel(role, "processing")}
          </h1>
        </div>
        <code
          aria-atomic="true"
          aria-live="polite"
          className="font-medium font-mono text-sm"
          id="factory-reference-summary"
        >
          {formatFactoryCode(effectiveDraft.id) || "—"}
        </code>
      </div>
      <RecoverableForm
        className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_260px]"
        onSubmit={submit}
      >
        <FieldGroup>
          <FieldSet aria-label={sectionConfig.processing.singular}>
            <FieldGroup className="grid gap-5 sm:grid-cols-2">
              <OperationFields
                draft={effectiveDraft}
                fields={fields}
                initialDraft={initialDraft}
                master={master}
                onChange={changeValue}
                records={records}
                section="processing"
              />
            </FieldGroup>
          </FieldSet>
          <SlabRecordSelection
            draft={effectiveDraft}
            initialDraft={initialDraft}
            loading={loading || !stageSettled}
            onChange={onChangeDraft}
            onPieceChange={changePiece}
            piece={piece}
            pieces={NO_PIECE_OPTIONS}
            records={records}
            renderPiecePicker={renderPiecePicker}
            section="processing"
          />
          <ProcessingScrapOutcomes
            draft={effectiveDraft}
            editing={Boolean(initialDraft)}
            onChange={onChangeDraft}
            records={records}
          />
          {(effectiveDraft.selectedIds.length === 0 ||
            processedSlabIds(effectiveDraft).length > 0) && (
            <ProcessingConsumables
              draft={effectiveDraft}
              onAdd={onAddLine}
              onChange={changeValue}
              onCreateConsumable={onCreateConsumableLine}
              onRemove={onRemoveLine}
              records={records}
            />
          )}
          <NotesField
            id="factory-notes"
            onChange={onChangeNotes}
            value={effectiveDraft.values.notes}
          />
          {error !== null && <FieldError role="alert">{error}</FieldError>}
          <div className="erp-form-footer flex flex-wrap justify-end gap-2">
            <div className="erp-form-actions flex items-center gap-2">
              <DraftCancelButton onCancel={onCancel} />
              <Button disabled={effectiveDraft.id.trim() === ""} type="submit">
                <CheckIcon data-icon="inline-start" />
                {initialDraft ? "Save changes" : "Save processing job"}
              </Button>
            </div>
          </div>
        </FieldGroup>
        <OperationSummary
          draft={effectiveDraft}
          records={records}
          role={role}
          section="processing"
        />
      </RecoverableForm>
    </div>
  );
}

export function ProcessingForm({
  initialDraft,
  onCancel,
  onSave,
  startingProcess,
}: ProcessingFormProps) {
  const userId = useSessionUserId();
  const recovery = useContext(FormDraftContext);
  const recoveredDraft = recovery?.initialDraft;
  // The next reference and — when editing — the entry's own rows. The queue itself is the
  // picker's, read a page at a time, so opening the form never sends the whole work in progress.
  const { data, error, refetch } = useProcessingForm(userId, initialDraft?.id);
  const retry = useCallback(async () => {
    await refetch();
  }, [refetch]);
  if (error) {
    return (
      <DataAreaError
        message={errorMessage(error, "The processing form could not be loaded.")}
        onRetry={retry}
      />
    );
  }
  // An edit waits for the read its editor prefetched; a create paints at once and fills the
  // reference when it lands.
  if (initialDraft !== undefined && data === undefined) {
    return null;
  }
  return (
    <ProcessingFormSeed
      data={data}
      initialDraft={initialDraft}
      onCancel={onCancel}
      onSave={onSave}
      recoveredDraft={recoveredDraft}
      startingProcess={startingProcess}
    />
  );
}
