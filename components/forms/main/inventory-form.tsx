"use client";

import { ArrowLeftIcon, CheckIcon } from "lucide-react";
import { type ReactNode, useCallback, useEffect, useMemo, useState } from "react";
import { DraftCancelButton } from "@/components/forms/fields/draft-cancel-button";
import { LotImagesField } from "@/components/forms/fields/lot-images-field";
import { LotPieceSelect } from "@/components/forms/fields/lot-piece-select";
import { NotesField } from "@/components/forms/fields/notes-field";
import type { SlabPiecePickerProps } from "@/components/forms/fields/slab-selection";
import { FormContextError, FormContextSkeleton } from "@/components/forms/parts/form-context-state";
import { OperationFields } from "@/components/forms/parts/operation-fields";
import { OperationSummary } from "@/components/forms/parts/operation-summary";
import { RecoverableForm } from "@/components/forms/parts/recoverable-form";
import { SlabRecordSelection } from "@/components/forms/parts/slab-record-selection";
import { useMasterData } from "@/components/providers/master-data-provider";
import { useRole } from "@/components/providers/role-provider";
import { useSessionUserId } from "@/components/providers/session-user-provider";
import { DataAreaError } from "@/components/shared/data-area-error";
import { Button } from "@/components/ui/button";
import { FieldError, FieldGroup, FieldSet } from "@/components/ui/field";
import { useFactoryOperationForm } from "@/hooks/use-factory-operation-form";
import { useFormHeadingFocus } from "@/hooks/use-form-heading-focus";
import { type FactoryRecord, sectionConfig } from "@/lib/factory/data";
import { formatFactoryCode } from "@/lib/factory/factory-codes";
import type { FactoryDraft, FactoryRecords } from "@/lib/factory/factory-operations";
import { createFactoryFormContext, mergeLotRecords } from "@/lib/factory/form-context";
import { getSlabPieceCode } from "@/lib/factory/slab-quick-selection";
import type { MasterData } from "@/lib/masters/master-data";
import { getSectionActionLabel, prepareSectionDraft } from "@/lib/shell/access";
import { useFormDrafts } from "@/lib/stores/form-drafts";
import { useLotFormContext } from "@/queries/lots/use-lot-form-context";
import { useLotPieceCandidates } from "@/queries/lots/use-lot-piece-candidates";
import { useLotPieceSlabs, useLotSeedSlabs } from "@/queries/lots/use-lot-piece-slabs";
import type { LotFormContextRead, LotPieceSlabsRead } from "@/types/lot-form-context";
import { errorMessage } from "@/utils/error-message";
import { findLatestFormDraft } from "@/utils/form-drafts";

const SLAB_CODE_PATTERN = /^(.+)-S\d+$/;

/**
 * The lot forms own the piece picker, so the shared control gets no options to default to: a new
 * lot opens with no piece selected, and only a draft's own selection opens one.
 */
const NO_PIECE_OPTIONS: { label: string; value: string }[] = [];

/** The piece a slab id names (`QAT13-40-26/1-S4` is piece `QAT13-40-26/1`), from the code alone. */
function slabPieceOf(id: string): string | null {
  return id.match(SLAB_CODE_PATTERN)?.[1] ?? null;
}

/** The pieces a selection names whose rows the form's own read does not carry. */
function namedLotPieces(
  records: Partial<FactoryRecords>,
  selectedIds: readonly string[]
): string[] {
  const carried = new Set((records.slabs ?? []).map((slab) => getSlabPieceCode(slab)));
  const pieces = new Set<string>();
  for (const id of selectedIds) {
    const piece = slabPieceOf(id);
    if (piece !== null && !carried.has(piece)) {
      pieces.add(piece);
    }
  }
  return [...pieces];
}

/** The first saved slab's piece, which the picker opens on for a draft that has a selection. */
function firstSelectedPiece(rows: FactoryRecord[], selectedIds: readonly string[]): string | null {
  if (selectedIds.length === 0) {
    return null;
  }
  const selected = new Set(selectedIds);
  const row = rows.find((slab) => selected.has(slab.id));
  return row ? getSlabPieceCode(row) : null;
}

/**
 * A recovered create draft's selection, so the draft opens with the slabs it saved. The draft
 * provider recovers the latest draft for this role and section; the form reads the same entry to
 * load the pieces it names before the draft starts.
 */
function recoveredLotSelection(role: ReturnType<typeof useRole>["role"]): string[] {
  const entry = findLatestFormDraft(useFormDrafts.getState().entries, { role, section: "lots" });
  return entry?.section === "lots" ? entry.draft.selectedIds : [];
}

interface InventoryFormProps {
  focusQuotedPrice?: boolean;
  initialDraft?: FactoryDraft;
  onCancel: () => void;
  onSave: (draft: FactoryDraft, context?: { requestId?: string }) => void | Promise<void>;
  startingSlabIds?: string[];
}

export function InventoryForm({
  focusQuotedPrice = false,
  initialDraft,
  onCancel,
  onSave,
  startingSlabIds,
}: InventoryFormProps) {
  const userId = useSessionUserId();
  const { data, error } = useLotFormContext(userId, initialDraft?.id ?? null);
  const [priceOnly, setPriceOnly] = useState(Boolean(focusQuotedPrice && initialDraft));
  const [imageBusy, setImageBusy] = useState(false);
  const { data: master } = useMasterData();
  const { role } = useRole();
  // Read here as well as in the seed, so a create with a recovered selection waits for the rows
  // that render it instead of painting a selection the read has not described yet.
  const recovered = useMemo(() => recoveredLotSelection(role), [role]);
  const excludePrice = priceOnly && initialDraft;
  const prepareDraftForSubmit = useCallback(
    (current: FactoryDraft): FactoryDraft =>
      excludePrice
        ? {
            ...initialDraft,
            values: { ...initialDraft.values, quotedPrice: current.values.quotedPrice },
          }
        : current,
    [excludePrice, initialDraft]
  );
  const focusPriceOnMount = useCallback(
    (form: HTMLFormElement | null) => {
      if (form && focusQuotedPrice && role === "admin") {
        form.querySelector<HTMLInputElement>("#factory-quotedPrice")?.focus();
      }
    },
    [focusQuotedPrice, role]
  );
  const unlockLot = useCallback(() => setPriceOnly(false), []);
  // The quoted-price review focuses its price field instead of the heading.
  const headingRef = useFormHeadingFocus(!(focusQuotedPrice && role === "admin"));
  let formTitle = initialDraft
    ? `Edit ${sectionConfig.lots.singular.toLowerCase()}`
    : getSectionActionLabel(role, "lots");
  let saveLabel = initialDraft ? "Save changes" : "Save lot";
  if (priceOnly) {
    formTitle = "Review lot";
    saveLabel = "Update quoted price";
  }
  const backLabel = `Back to ${sectionConfig.lots.label.toLowerCase()}`;
  // A lot's reference never changes while its form is open, so the header can read it here.
  const reference = initialDraft?.id ?? data?.nextReference ?? "";
  // A plain create paints at once and takes the reference when it lands; an edit, the organise
  // dialog's create and a recovered draft wait for the read their rows come from.
  const waitsForRead =
    initialDraft !== undefined || (startingSlabIds?.length ?? 0) > 0 || recovered.length > 0;
  let body: ReactNode;
  if (error !== null) {
    body = (
      <FormContextError
        backLabel={backLabel}
        message={error?.message ?? "The lot form could not be loaded."}
        onCancel={onCancel}
      />
    );
  } else if (data === undefined && waitsForRead) {
    body = <FormContextSkeleton />;
  } else {
    body = (
      <InventoryFormSeed
        data={data}
        focusPriceOnMount={focusPriceOnMount}
        imageBusy={imageBusy}
        initialDraft={initialDraft}
        master={master}
        onCancel={onCancel}
        onSave={onSave}
        onSetImageBusy={setImageBusy}
        onUnlockLot={unlockLot}
        prepareDraftForSubmit={prepareDraftForSubmit}
        priceOnly={priceOnly}
        recoveredSelection={recovered}
        role={role}
        saveLabel={saveLabel}
        startingSlabIds={startingSlabIds}
      />
    );
  }
  return (
    <div className="erp-preview-form mx-auto flex w-full max-w-6xl flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Button
            aria-label={backLabel}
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
            {formTitle}
          </h1>
        </div>
        <code
          aria-atomic="true"
          aria-live="polite"
          className="font-medium font-mono text-sm"
          id="factory-reference-summary"
        >
          {formatFactoryCode(reference) || "—"}
        </code>
      </div>
      {body}
    </div>
  );
}

interface InventoryFormFieldsProps {
  focusPriceOnMount: (form: HTMLFormElement | null) => void;
  imageBusy: boolean;
  initialDraft?: FactoryDraft;
  master: MasterData;
  onCancel: () => void;
  onSave: (draft: FactoryDraft, context?: { requestId?: string }) => void | Promise<void>;
  onSetImageBusy: (busy: boolean) => void;
  onUnlockLot: () => void;
  prepareDraftForSubmit: (draft: FactoryDraft) => FactoryDraft;
  priceOnly: boolean;
  role: ReturnType<typeof useRole>["role"];
  saveLabel: string;
  startingSlabIds?: string[];
}

interface InventoryFormSeedProps extends InventoryFormFieldsProps {
  /** A create paints before its own read lands; an edit always has it. */
  data?: LotFormContextRead;
  /** A recovered draft's saved selection, read before the draft starts. */
  recoveredSelection: readonly string[];
}

/**
 * The saved selection's pieces before the draft starts. The form's own read carries the edited
 * lot's pieces; a recovered draft, or the slabs the organise dialog sends over, may name pieces it
 * does not, so those are read first and the form body mounts once they are, exactly as the
 * processing form seeds a shortcut's pieces. A create with no selection has none to read.
 */
function InventoryFormSeed({
  data,
  initialDraft,
  recoveredSelection,
  role,
  startingSlabIds,
  ...rest
}: InventoryFormSeedProps) {
  const userId = useSessionUserId();
  // The edited record's members, the slabs the organise dialog sent over and a recovered draft's
  // selection: every piece they name that the read does not carry is loaded before the draft opens.
  const openingSelection = useMemo(
    () => initialDraft?.selectedIds ?? startingSlabIds ?? recoveredSelection,
    [initialDraft, recoveredSelection, startingSlabIds]
  );
  const selectedIds = useMemo(
    () => [
      ...new Set([
        ...(initialDraft?.selectedIds ?? []),
        ...(startingSlabIds ?? []),
        ...recoveredSelection,
      ]),
    ],
    [initialDraft, recoveredSelection, startingSlabIds]
  );
  // Before the read lands nothing is carried yet, so every named piece is read; only a create
  // with no selection paints that early.
  const named = useMemo(
    () => namedLotPieces(data?.records ?? {}, selectedIds),
    [data, selectedIds]
  );
  const seeds = useLotSeedSlabs(userId, named);
  const retry = useCallback(async () => {
    await seeds.refetch();
  }, [seeds.refetch]);
  if (seeds.error) {
    return (
      <DataAreaError
        message={errorMessage(seeds.error, "The slabs for this selection could not be loaded.")}
        onRetry={retry}
      />
    );
  }
  if (seeds.loading) {
    return <FormContextSkeleton />;
  }
  return (
    <InventoryFormBody
      {...rest}
      context={data}
      initialDraft={initialDraft}
      initialSelectedIds={openingSelection}
      role={role}
      seedRecords={seeds.rows.map((read) => read.records)}
      startingSlabIds={startingSlabIds}
    />
  );
}

interface InventoryFormDraftProps extends InventoryFormFieldsProps {
  /** The edited lot's read; a create paints before its own read lands. */
  context?: LotFormContextRead;
  /** The slabs the draft opened with, so the picker opens on their piece. */
  initialSelectedIds: readonly string[];
  /** The rows the seed reads carried, merged into the edited lot's own read. */
  seedRecords: Partial<FactoryRecords>[];
}

function InventoryFormBody({
  context,
  focusPriceOnMount,
  imageBusy,
  initialDraft,
  initialSelectedIds,
  master,
  onCancel,
  onSave,
  onSetImageBusy,
  onUnlockLot,
  prepareDraftForSubmit,
  priceOnly,
  role,
  saveLabel,
  seedRecords,
  startingSlabIds,
}: InventoryFormDraftProps) {
  const userId = useSessionUserId();
  const [picked, setPicked] = useState<string | null>(null);
  // Earlier pieces stay loaded while the picker shows another one, so the summary keeps them.
  const [rowsByPiece, setRowsByPiece] = useState<Record<string, LotPieceSlabsRead>>({});
  const picker = useLotPieceCandidates(userId, null);
  const baseRecords = useMemo(
    () => mergeLotRecords(context?.records, ...seedRecords),
    [context, seedRecords]
  );
  const carryPiece = useMemo(
    () => firstSelectedPiece(baseRecords.slabs, initialSelectedIds),
    [baseRecords.slabs, initialSelectedIds]
  );
  // Only a draft's own selection opens the picker; a new lot waits for the user's choice.
  const wantedPiece = picked ?? carryPiece;
  const wantedCarried =
    wantedPiece !== null &&
    (rowsByPiece[wantedPiece] !== undefined ||
      baseRecords.slabs.some((slab) => getSlabPieceCode(slab) === wantedPiece));
  const pieceRead = useLotPieceSlabs(userId, wantedCarried ? null : wantedPiece);
  useEffect(() => {
    const read = pieceRead.data;
    if (!read) {
      return;
    }
    setRowsByPiece((current) =>
      current[read.piece] === read ? current : { ...current, [read.piece]: read }
    );
  }, [pieceRead.data]);
  const records = useMemo(
    () => mergeLotRecords(baseRecords, ...Object.values(rowsByPiece).map((read) => read.records)),
    [baseRecords, rowsByPiece]
  );
  // The picker's spinner belongs to a page or a chosen piece's rows, not to the choice itself.
  const rowsLoading = picker.isLoading || (wantedPiece !== null && !wantedCarried);
  // Nothing chosen yet: the empty hint belongs to a lot with no eligible slabs, not to one the
  // user has not chosen from, so the slab section waits while the picker reports pieces.
  const waitingForPiece = wantedPiece === null && picker.total !== 0;
  const slabLoading = rowsLoading || waitingForPiece;
  const changePiece = useCallback((value: string | null) => setPicked(value), []);
  const renderPiecePicker = useCallback(
    ({ id, onChange, value }: SlabPiecePickerProps) => (
      <LotPieceSelect
        emptyText="No eligible slabs for this source or stage."
        fetcher={picker.fetcher}
        id={id}
        loading={rowsLoading}
        onChange={onChange}
        queryKey={picker.queryKey}
        total={picker.total}
        value={value}
      />
    ),
    [picker.fetcher, picker.queryKey, picker.total, rowsLoading]
  );
  const formContext = useMemo(
    () =>
      createFactoryFormContext({
        ...(context?.edit === undefined ? {} : { edit: context.edit }),
        ...(context?.nextReference === undefined ? {} : { nextReference: context.nextReference }),
        records,
      }),
    [context, records]
  );
  const { draft, error, fields, submit, update, updateLotImages, updateNotes, updateValue } =
    useFactoryOperationForm({
      // A create can resume a draft saved before its reference landed, so a blank id fills when the
      // read arrives; the hook keeps any id a draft already has.
      awaitingReference: initialDraft === undefined,
      context: formContext,
      initialDraft,
      master,
      onCancel,
      onSave,
      prepareDraftForSubmit,
      section: "lots",
      startingSlabIds,
    });
  const visibleDraft = prepareSectionDraft(
    role,
    "lots",
    priceOnly ? prepareDraftForSubmit(draft) : draft,
    initialDraft
  );
  const focusPrice = useCallback(() => {
    document.getElementById("factory-quotedPrice")?.focus();
  }, []);
  return (
    <RecoverableForm
      className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_300px]"
      onSubmit={submit}
      ref={focusPriceOnMount}
    >
      <FieldGroup>
        <FieldSet aria-label={sectionConfig.lots.singular}>
          <FieldGroup className="grid gap-5 sm:grid-cols-2">
            <OperationFields
              draft={visibleDraft}
              editableFieldKey={priceOnly ? "quotedPrice" : undefined}
              fields={fields}
              initialDraft={initialDraft}
              master={master}
              onChange={updateValue}
              records={records}
              section="lots"
            />
          </FieldGroup>
        </FieldSet>
        <fieldset disabled={priceOnly}>
          <SlabRecordSelection
            draft={visibleDraft}
            initialDraft={initialDraft}
            loading={slabLoading}
            onChange={update}
            onPieceChange={changePiece}
            piece={wantedPiece}
            pieces={NO_PIECE_OPTIONS}
            records={records}
            renderPiecePicker={renderPiecePicker}
            section="lots"
          />
        </fieldset>
        <fieldset disabled={priceOnly}>
          <NotesField
            id="factory-notes"
            onChange={updateNotes}
            value={visibleDraft.values.notes || ""}
          />
        </fieldset>
        <fieldset disabled={priceOnly}>
          <LotImagesField
            images={visibleDraft.lotImages ?? []}
            onBusyChange={onSetImageBusy}
            onChange={updateLotImages}
          />
        </fieldset>
        {error !== null && <FieldError role="alert">{error}</FieldError>}
        <div className="erp-form-footer flex flex-wrap justify-end gap-2">
          <div className="erp-form-actions flex items-center gap-2">
            <DraftCancelButton onCancel={onCancel} />
            {priceOnly ? (
              <Button onClick={onUnlockLot} type="button" variant="outline">
                Edit lot
              </Button>
            ) : null}
            <Button
              disabled={
                imageBusy ||
                draft.id.trim() === "" ||
                (priceOnly && !(draft.values.quotedPrice || "").trim())
              }
              type="submit"
            >
              <CheckIcon data-icon="inline-start" />
              {saveLabel}
            </Button>
          </div>
        </div>
      </FieldGroup>
      <OperationSummary
        draft={visibleDraft}
        onSetQuotedPrice={focusPrice}
        records={records}
        role={role}
        section="lots"
      />
    </RecoverableForm>
  );
}
