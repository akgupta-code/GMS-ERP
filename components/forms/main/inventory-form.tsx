"use client";

import { ArrowLeftIcon, CheckIcon } from "lucide-react";
import { type ReactNode, useCallback, useEffect, useMemo, useState } from "react";
import { DraftCancelButton } from "@/components/forms/fields/draft-cancel-button";
import { LotImagesField } from "@/components/forms/fields/lot-images-field";
import { LotPieceSelect } from "@/components/forms/fields/lot-piece-select";
import { NotesField } from "@/components/forms/fields/notes-field";
import type { SlabPiecePickerProps } from "@/components/forms/fields/slab-selection";
import { FormContextError } from "@/components/forms/parts/form-context-state";
import { OperationFields } from "@/components/forms/parts/operation-fields";
import { OperationSummary } from "@/components/forms/parts/operation-summary";
import { RecoverableForm } from "@/components/forms/parts/recoverable-form";
import { SlabRecordSelection } from "@/components/forms/parts/slab-record-selection";
import { useRole } from "@/components/providers/role-provider";
import { useSessionUserId } from "@/components/providers/session-user-provider";
import { DataAreaError } from "@/components/shared/data-area-error";
import { Button } from "@/components/ui/button";
import { FieldError, FieldGroup, FieldSet } from "@/components/ui/field";
import { useFactoryOperationForm } from "@/hooks/use-factory-operation-form";
import { useFormHeadingFocus } from "@/hooks/use-form-heading-focus";
import type { LotFormReads } from "@/hooks/use-lot-form-reads";
import { type FactoryRecord, sectionConfig } from "@/lib/factory/data";
import { formatFactoryCode } from "@/lib/factory/factory-codes";
import type { FactoryDraft, FactoryRecords } from "@/lib/factory/factory-operations";
import { createFactoryFormContext, mergeLotRecords } from "@/lib/factory/form-context";
import { getSlabPieceCode } from "@/lib/factory/slab-quick-selection";
import { getSectionActionLabel, prepareSectionDraft } from "@/lib/shell/access";
import { useLotPieceCandidates } from "@/queries/lots/use-lot-piece-candidates";
import { useLotPieceSlabs } from "@/queries/lots/use-lot-piece-slabs";
import type { LotFormContextRead, LotPieceSlabsRead } from "@/types/lot-form-context";
import { errorMessage } from "@/utils/error-message";

/**
 * The lot forms own the piece picker, so the shared control gets no options to default to: a new
 * lot opens with no piece selected, and only a draft's own selection opens one.
 */
const NO_PIECE_OPTIONS: { label: string; value: string }[] = [];

/** The first saved slab's piece, which the picker opens on for a draft that has a selection. */
function firstSelectedPiece(rows: FactoryRecord[], selectedIds: readonly string[]): string | null {
  if (selectedIds.length === 0) {
    return null;
  }
  const selected = new Set(selectedIds);
  const row = rows.find((slab) => selected.has(slab.id));
  return row ? getSlabPieceCode(row) : null;
}

interface InventoryFormProps {
  /** Whether the form edits a saved lot. Set by the route, so a loading edit still reads as one. */
  editing: boolean;
  focusQuotedPrice?: boolean;
  /** The saved lot, once it has loaded; absent while it loads and for a new lot. */
  initialDraft?: FactoryDraft;
  onCancel: () => void;
  onSave: (draft: FactoryDraft, context?: { requestId?: string }) => void | Promise<void>;
  /** The lot's reads from the route. The form paints from them once the route lifts its overlay. */
  reads: LotFormReads;
  startingSlabIds?: string[];
}

export function InventoryForm({
  editing,
  focusQuotedPrice = false,
  initialDraft,
  onCancel,
  onSave,
  reads,
  startingSlabIds,
}: InventoryFormProps) {
  const [priceOnly, setPriceOnly] = useState(Boolean(focusQuotedPrice && initialDraft));
  const [imageBusy, setImageBusy] = useState(false);
  const { role } = useRole();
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
  const retrySeeds = useCallback(async () => {
    await reads.retrySeeds();
  }, [reads.retrySeeds]);
  // Only a draft's own selection opens the picker; the edited lot's members come from its read.
  const openingSelection = useMemo(
    () => initialDraft?.selectedIds ?? startingSlabIds ?? reads.recovered,
    [initialDraft, reads.recovered, startingSlabIds]
  );
  let formTitle = editing
    ? `Edit ${sectionConfig.lots.singular.toLowerCase()}`
    : getSectionActionLabel(role, "lots");
  let saveLabel = editing ? "Save changes" : "Save lot";
  if (priceOnly) {
    formTitle = "Review lot";
    saveLabel = "Update quoted price";
  }
  const backLabel = `Back to ${sectionConfig.lots.label.toLowerCase()}`;
  // A lot's reference never changes while its form is open, so the header can read it here.
  const reference = initialDraft?.id ?? reads.context?.nextReference ?? "";
  let body: ReactNode;
  if (reads.contextError) {
    body = (
      <FormContextError
        backLabel={backLabel}
        message={reads.contextError.message}
        onCancel={onCancel}
      />
    );
  } else if (reads.seedError) {
    body = (
      <DataAreaError
        message={errorMessage(reads.seedError, "The slabs for this selection could not be loaded.")}
        onRetry={retrySeeds}
      />
    );
  } else {
    body = (
      <InventoryFormBody
        context={reads.context}
        focusPriceOnMount={focusPriceOnMount}
        imageBusy={imageBusy}
        initialDraft={initialDraft}
        initialSelectedIds={openingSelection}
        onCancel={onCancel}
        onSave={onSave}
        onSetImageBusy={setImageBusy}
        onUnlockLot={unlockLot}
        prepareDraftForSubmit={prepareDraftForSubmit}
        priceOnly={priceOnly}
        role={role}
        saveLabel={saveLabel}
        seedRecords={reads.seedRecords}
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

interface InventoryFormBodyProps {
  /** The edited lot's read; absent while it loads, so the form paints blank under the overlay. */
  context?: LotFormContextRead;
  focusPriceOnMount: (form: HTMLFormElement | null) => void;
  imageBusy: boolean;
  initialDraft?: FactoryDraft;
  /** The slabs the draft opened with, so the picker opens on their piece. */
  initialSelectedIds: readonly string[];
  onCancel: () => void;
  onSave: (draft: FactoryDraft, context?: { requestId?: string }) => void | Promise<void>;
  onSetImageBusy: (busy: boolean) => void;
  onUnlockLot: () => void;
  prepareDraftForSubmit: (draft: FactoryDraft) => FactoryDraft;
  priceOnly: boolean;
  role: ReturnType<typeof useRole>["role"];
  saveLabel: string;
  /** The rows the seed reads carried, merged into the lot's own read. */
  seedRecords: Partial<FactoryRecords>[];
  startingSlabIds?: string[];
}

function InventoryFormBody({
  context,
  focusPriceOnMount,
  imageBusy,
  initialDraft,
  initialSelectedIds,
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
}: InventoryFormBodyProps) {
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
  const {
    draft,
    error,
    fields,
    master,
    submit,
    submitting,
    update,
    updateLotImages,
    updateNotes,
    updateValue,
  } = useFactoryOperationForm({
    // A create can resume a draft saved before its reference landed, so a blank id fills when the
    // read arrives; the hook keeps any id a draft already has.
    awaitingReference: initialDraft === undefined,
    context: formContext,
    initialDraft,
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
                submitting ||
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
        master={master}
        onSetQuotedPrice={focusPrice}
        records={records}
        role={role}
        section="lots"
      />
    </RecoverableForm>
  );
}
