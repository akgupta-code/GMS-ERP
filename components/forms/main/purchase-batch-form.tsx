"use client";

import { ArrowLeftIcon, CheckIcon, PlusIcon } from "lucide-react";
import {
  type ChangeEvent,
  type FormEvent,
  type SetStateAction,
  useCallback,
  useMemo,
  useState,
} from "react";
import { ColorInputField } from "@/components/forms/fields/color-input-field";
import { DraftCancelButton } from "@/components/forms/fields/draft-cancel-button";
import { MasterOperationInput } from "@/components/forms/fields/master-operation-input";
import { NotesField } from "@/components/forms/fields/notes-field";
import { FormContextPending } from "@/components/forms/parts/form-context-state";
import { PurchaseBlockRow } from "@/components/forms/parts/purchase-block-row";
import { RecoverableForm } from "@/components/forms/parts/recoverable-form";
import {
  PurchaseUnitChangeDialog,
  type PurchaseUnitChangeRow,
} from "@/components/modals/purchase-unit-change-dialog";
import { useSessionUserId } from "@/components/providers/session-user-provider";
import { SummaryValues } from "@/components/shared/summary-values";
import { Button } from "@/components/ui/button";
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useDraftMasters, useDraftRateSchedule } from "@/hooks/use-draft-masters";
import { useFormDraftState } from "@/hooks/use-form-draft-state";
import { useFormHeadingFocus } from "@/hooks/use-form-heading-focus";
import { useQuarryColourLookup } from "@/hooks/use-quarry-colour-lookup";
import { createRecordId } from "@/lib/factory/create-record-id";
import { formatFactoryCode } from "@/lib/factory/factory-codes";
import {
  decimal,
  type FactoryDraft,
  getBlockPurchaseAmount,
  getFactoryFields,
  withDraftLabel,
} from "@/lib/factory/factory-operations";
import { createFactoryFormContext, nextBlockCodeFromContext } from "@/lib/factory/form-context";
import {
  getPurchaseBatchTotals,
  newPurchaseBatchDraftFromContext,
  purchaseSharedKeys,
  validatePurchaseBatchLocal,
} from "@/lib/factory/purchase-batches";
import { createEmptyMasterData } from "@/lib/masters/master-data";
import { usePurchaseFormContext } from "@/queries/purchases/use-purchase-form-context";
import type { FactoryFormContextInput } from "@/types/factory-form-context";
import { formatAmount } from "@/utils/format-money";

/** A new batch's defaults never need a master pick, so creation reads nothing. */
const EMPTY_MASTER = createEmptyMasterData();

interface PurchaseBatchFormProps {
  /** Whether the form edits a saved purchase. Set by the route, so a loading edit still reads as one. */
  editing: boolean;
  /** The saved purchase, once it has loaded; absent while it loads and for a new purchase. */
  initialDraft?: FactoryDraft;
  onCancel: () => void;
  onSave: (draft: FactoryDraft, context?: { requestId?: string }) => void | Promise<void>;
}

/**
 * The batch form paints its draft, then fills the reference and block numbering its read brings. An
 * edit's Save waits for the quarry list the read brings, which the edit's block-code check reads.
 * The route covers the form with a loading overlay until the saved purchase and that read land, and
 * remounts the form with the loaded purchase as its draft.
 */
export function PurchaseBatchForm({
  editing,
  initialDraft,
  onCancel,
  onSave,
}: PurchaseBatchFormProps) {
  const userId = useSessionUserId();
  const read = usePurchaseFormContext(userId);
  const heading = editing ? "Edit purchase" : "New purchase";
  if (read.error !== null) {
    return (
      <FormContextPending
        backLabel="Back to block purchases"
        error={read.error}
        heading={heading}
        onCancel={onCancel}
      />
    );
  }
  return (
    <PurchaseBatchFields
      data={read.data}
      editing={editing}
      initialDraft={initialDraft}
      onCancel={onCancel}
      onSave={onSave}
    />
  );
}

function PurchaseBatchFields({
  data,
  editing,
  initialDraft,
  onCancel,
  onSave,
}: PurchaseBatchFormProps & { data?: FactoryFormContextInput }) {
  const context = useMemo(() => createFactoryFormContext(data), [data]);
  const purchaseFields = getFactoryFields("blocks", EMPTY_MASTER).filter((field) =>
    purchaseSharedKeys.some((key) => key === field.key)
  );
  // Frozen at mount: while the read is in flight the draft starts blank and takes the reference
  // when it lands; block codes stay blank until its numbering does. A recovered draft keeps its own.
  const [awaitingReference] = useState(() => data === undefined);
  const {
    complete,
    draft: storedDraft,
    draftId,
    setDraft: setStoredDraft,
  } = useFormDraftState(() => {
    if (initialDraft) {
      return initialDraft;
    }
    const created = newPurchaseBatchDraftFromContext(context, EMPTY_MASTER);
    return awaitingReference ? { ...created, id: "", purchaseId: "" } : created;
  });
  // Only the blank id a still-loading read left is filled; a recovered draft already has one.
  const reference = context.nextPurchaseId?.trim();
  const withReference = useCallback(
    (next: FactoryDraft): FactoryDraft =>
      !next.id.trim() && reference ? { ...next, id: reference, purchaseId: reference } : next,
    [reference]
  );
  const draft = useMemo(() => withReference(storedDraft), [storedDraft, withReference]);
  const setDraft = useCallback(
    (action: SetStateAction<FactoryDraft>) => {
      setStoredDraft((current) =>
        withReference(typeof action === "function" ? action(current) : action)
      );
    },
    [setStoredDraft, withReference]
  );
  const rateSchedule = useDraftRateSchedule("blocks", draft);
  const master = useDraftMasters("blocks", draft, context.quarries, rateSchedule.data);
  const lookupQuarryColour = useQuarryColourLookup();
  // A create waits for the reference and block numbering its read brings, since a code or a save
  // before they land would be numbered from rows this form did not read. An edit names its codes
  // from the saved blocks and waits only for the quarry list its block-code check reads.
  const ready = editing
    ? context.quarries !== undefined
    : (!awaitingReference || Boolean(reference)) && context.blockNumbering !== undefined;
  const [addCount, setAddCount] = useState("1");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [unitChangeOpen, setUnitChangeOpen] = useState(false);
  const headingRef = useFormHeadingFocus();
  const totals = getPurchaseBatchTotals(draft);
  const updateValue = useCallback(
    (key: string, value: string, label?: string) => {
      setDraft((current) => {
        const [lineId, lineKey] = key.split("::");
        if (lineKey) {
          return {
            ...current,
            lines: current.lines.map((line) =>
              line.id === lineId ? { ...line, values: { ...line.values, [lineKey]: value } } : line
            ),
          };
        }
        const labels = withDraftLabel(current.labels, key, value, label);
        if (key !== "quarry") {
          return { ...current, labels, values: { ...current.values, [key]: value } };
        }
        return {
          ...current,
          labels: withDraftLabel(labels, "colour", "", undefined),
          values: { ...current.values, colour: "", quarry: value },
        };
      });
      if (key === "quarry") {
        // The quarry's colours are read on demand; the lookup fills a single-colour quarry.
        lookupQuarryColour(value)
          .then((colour) => {
            if (!colour) {
              return;
            }
            setDraft((current) =>
              current.values.quarry === value && current.values.colour !== colour.id
                ? {
                    ...current,
                    labels: withDraftLabel(current.labels, "colour", colour.id, colour.name),
                    values: { ...current.values, colour: colour.id },
                  }
                : current
            );
          })
          .catch(() => undefined);
      }
      setError(null);
    },
    [lookupQuarryColour, setDraft]
  );
  const updateNotes = useCallback(
    (event: ChangeEvent<HTMLTextAreaElement>) => updateValue("notes", event.target.value),
    [updateValue]
  );
  const updateAddCount = useCallback((event: ChangeEvent<HTMLInputElement>) => {
    setAddCount(event.target.value);
    setError(null);
  }, []);
  const addBlocks = useCallback(() => {
    const count = Number(addCount);
    if (!Number.isInteger(count) || count < 1 || count > 100) {
      setError("Add between 1 and 100 blocks at a time.");
      return;
    }
    const lines = Array.from({ length: count }, () => ({
      id: createRecordId(),
      values: { billedQuantity: "", price: "" },
    }));
    setDraft((current) => ({ ...current, lines: [...current.lines, ...lines] }));
    setError(null);
  }, [addCount, setDraft]);
  const removeBlock = useCallback(
    (id: string) => {
      setDraft((current) =>
        current.lines.length > 1
          ? { ...current, lines: current.lines.filter((line) => line.id !== id) }
          : current
      );
      setError(null);
    },
    [setDraft]
  );
  const codeForIndex = useCallback(
    (index: number) =>
      ready
        ? nextBlockCodeFromContext(context, draft.values.quarry, draft.values.marked, index)
        : "",
    [context, draft.values.marked, draft.values.quarry, ready]
  );
  const save = useCallback(async () => {
    setSubmitting(true);
    try {
      await onSave(draft, { requestId: draftId });
      complete();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to save this purchase.");
    } finally {
      setSubmitting(false);
    }
  }, [complete, draft, draftId, onSave]);
  const submit = useCallback(
    async (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      // The reference and numbering this batch is validated against have not landed, so there is
      // no id to check or send; the save button is disabled for the same reason.
      if (!ready) {
        return;
      }
      // The batch is checked against the draft, the master data and the numbering it read;
      // whether the purchase reference already exists is the server's check on save.
      const message = validatePurchaseBatchLocal(draft, context, master, editing);
      if (message) {
        setError(message);
        return;
      }
      // The block codes carry the marking year, so an edit cannot move the date to another year.
      if (
        initialDraft &&
        draft.values.marked.slice(0, 4) !== initialDraft.values.marked.slice(0, 4)
      ) {
        setError("The block code must match its quarry, serial number, and marking year.");
        return;
      }
      // A pricing-method change reprices every block, so the amounts are shown before the save.
      if (initialDraft && draft.values.unit !== initialDraft.values.unit) {
        setUnitChangeOpen(true);
        return;
      }
      await save();
    },
    [context, draft, editing, initialDraft, master, ready, save]
  );
  const unitChangeRows = useMemo<PurchaseUnitChangeRow[]>(() => {
    if (!initialDraft) return [];
    return draft.lines.map((line) => {
      const saved = initialDraft.lines.find((item) => item.id === line.id);
      return {
        code: line.id,
        from: formatAmount(
          getBlockPurchaseAmount({ ...saved?.values, unit: initialDraft.values.unit })
        ),
        to: formatAmount(getBlockPurchaseAmount({ ...line.values, unit: draft.values.unit })),
      };
    });
  }, [draft, initialDraft]);
  const confirmUnitChange = useCallback(async () => {
    setUnitChangeOpen(false);
    await save();
  }, [save]);
  return (
    <div className="erp-preview-form mx-auto flex w-full max-w-6xl flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Button
            aria-label="Back to block purchases"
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
            {editing ? "Edit purchase" : "New purchase"}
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
        <FieldGroup className="min-w-0">
          <FieldSet aria-label="Purchase details">
            <FieldGroup className="grid gap-5 sm:grid-cols-2">
              {purchaseFields.map((field) =>
                field.key === "colour" ? (
                  <ColorInputField
                    field={field}
                    key={field.key}
                    onChange={updateValue}
                    quarryId={draft.values.quarry}
                    selectedLabel={draft.labels?.colour ?? null}
                    value={draft.values[field.key] ?? ""}
                  />
                ) : (
                  <MasterOperationInput
                    disabled={editing && field.key === "quarry"}
                    field={field}
                    key={field.key}
                    onChange={updateValue}
                    selectedLabel={draft.labels?.[field.key] ?? null}
                    value={draft.values[field.key] ?? ""}
                  />
                )
              )}
              <NotesField
                className="sm:col-span-2"
                id="purchase-notes"
                onChange={updateNotes}
                value={draft.values.notes}
              />
            </FieldGroup>
          </FieldSet>
          <FieldSet>
            <FieldLegend>Blocks · {totals.count}</FieldLegend>
            <FieldGroup>
              {draft.lines.map((line, index) => (
                <PurchaseBlockRow
                  canRemove={draft.lines.length > 1}
                  code={editing ? line.id : codeForIndex(index)}
                  index={index}
                  key={line.id}
                  line={line}
                  onChange={updateValue}
                  onRemove={editing ? undefined : removeBlock}
                  unit={draft.values.unit}
                />
              ))}
            </FieldGroup>
            {!editing && (
              <FieldGroup className="sm:max-w-sm">
                <Field>
                  <FieldLabel htmlFor="purchase-add-count">Additional blocks to add</FieldLabel>
                  <div className="flex items-center gap-2">
                    <Input
                      id="purchase-add-count"
                      inputMode="numeric"
                      max={100}
                      min={1}
                      onChange={updateAddCount}
                      step={1}
                      type="number"
                      value={addCount}
                    />
                    <Button onClick={addBlocks} type="button" variant="outline">
                      <PlusIcon data-icon="inline-start" />
                      Add blocks
                    </Button>
                  </div>
                </Field>
              </FieldGroup>
            )}
          </FieldSet>
          {error !== null && <FieldError role="alert">{error}</FieldError>}
          <div className="erp-form-footer flex flex-wrap justify-end gap-2">
            <div className="erp-form-actions flex items-center gap-2">
              <DraftCancelButton onCancel={onCancel} />
              <Button disabled={submitting || !ready} type="submit">
                <CheckIcon data-icon="inline-start" />
                {editing ? "Save changes" : "Save purchase"}
              </Button>
            </div>
          </div>
        </FieldGroup>
        <aside
          aria-label="Purchase batch summary"
          className="flex flex-col gap-4 border bg-card p-5 lg:sticky lg:top-0"
        >
          <h2 className="font-heading font-semibold text-base">Purchase summary</h2>
          <section>
            <h3 className="font-semibold text-sm">Purchase</h3>
            <SummaryValues
              rows={[
                ["Purchase batch", formatFactoryCode(draft.id)],
                ["Quarry", draft.labels?.quarry ?? ""],
                ["Colour", draft.labels?.colour ?? ""],
              ]}
            />
          </section>
          <section aria-live="polite">
            <h3 className="font-semibold text-sm">Quantity & cost</h3>
            <SummaryValues
              prominent="Total purchase amount"
              rows={[
                ["Blocks", String(totals.count)],
                ["Pricing method", draft.values.unit],
                ...(draft.values.unit === "CBM"
                  ? [["Total billed quantity", `${decimal(totals.billedQuantity, 3)} m³`] as const]
                  : []),
                ["Total purchase amount", formatAmount(totals.amount)],
              ]}
            />
          </section>
        </aside>
      </RecoverableForm>
      {editing ? (
        <PurchaseUnitChangeDialog
          onConfirm={confirmUnitChange}
          onOpenChange={setUnitChangeOpen}
          open={unitChangeOpen}
          pending={submitting}
          rows={unitChangeRows}
          unit={draft.values.unit}
        />
      ) : null}
    </div>
  );
}
