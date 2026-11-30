"use client";

import {
  type ChangeEvent,
  type FormEvent,
  type MouseEvent,
  type SetStateAction,
  useCallback,
  useMemo,
  useState,
} from "react";
import { useRole } from "@/components/providers/role-provider";
import { useSessionUserId } from "@/components/providers/session-user-provider";
import { useFormDraftState } from "@/hooks/use-form-draft-state";
import { createRecordId } from "@/lib/factory/create-record-id";
import type { FactorySectionId } from "@/lib/factory/data";
import { getDressingCuts, withDressingSource } from "@/lib/factory/dressing";
import {
  type FactoryDraft,
  type FactoryLine,
  type FactoryRecords,
  getBilledQuantity,
  getFieldOptions,
  getReceivingBlockLines,
  getSelectedSlabsArea,
  getSingleQuarryColour,
  selectableRecords,
  validateFactoryDraftLocal,
  withDraftLabel,
} from "@/lib/factory/factory-operations";
import { validateFactoryRecordEditLocal } from "@/lib/factory/factory-record-editing";
import { newFactoryDraftFromContext, nextBlockCodeFromContext } from "@/lib/factory/form-context";
import { withSawingSource } from "@/lib/factory/sawing";
import { migrateSlabDraft } from "@/lib/factory/slab-dimensions";
import { resetIneligibleConsumables } from "@/lib/masters/consumables";
import { updateRateIdentity } from "@/lib/masters/master-costs";
import type { MasterData, MasterRecord } from "@/lib/masters/master-data";
import { getQuarryColourLabel } from "@/lib/masters/master-data";
import { prepareSaleCustomerDraft, withSaleCustomer } from "@/lib/sales/sale-customers";
import { prepareSaleMeasurements } from "@/lib/sales/sale-measurements";
import { getSectionFields, prepareSectionDraft } from "@/lib/shell/access";
import { useBookingCustomers } from "@/queries/booking-customers/use-booking-customers";
import type { FactoryOperationFormInput } from "@/types/factory-form";
import type { FactoryFormContext } from "@/types/factory-form-context";
import type { LotImage } from "@/types/lot-image";
import type { ProcessingStart } from "@/types/production-reports";
import type { BookingCustomer } from "@/types/sale-bookings";
import { cloneData } from "@/utils/clone-data";
import { roundTo } from "@/utils/exact-decimal";

function withStartingProcess(
  initial: FactoryDraft,
  startingProcess: ProcessingStart | undefined,
  records: FactoryRecords
): FactoryDraft {
  if (!startingProcess) return initial;
  const draft = { ...initial, values: { ...initial.values, stage: startingProcess.stage } };
  const eligible = new Set(selectableRecords("processing", draft, records).map((slab) => slab.id));
  draft.selectedIds = startingProcess.selectedIds.filter((id) => eligible.has(id));
  return withProcessedArea("processing", draft, records);
}

function shouldResetSelection(section: FactorySectionId, key: string): boolean {
  return key === "stage" || key === "lot" || (section === "receiving" && key === "quarry");
}

function updateDraftValues(
  section: FactorySectionId,
  current: FactoryDraft,
  key: string,
  value: string,
  label: string | undefined,
  master: MasterData
): Pick<FactoryDraft, "labels" | "values"> {
  const values = updateRateIdentity(current.values, key, value);
  const labels = withDraftLabel(current.labels, key, value, label);
  if (section === "blocks" && key === "quarry") {
    const colour = getSingleQuarryColour(value, master);
    values.colour = colour;
    return {
      labels: withDraftLabel(labels, "colour", colour, getQuarryColourLabel(value, colour, master)),
      values,
    };
  }
  return { labels, values };
}

function processedAreaText(draft: FactoryDraft, records: FactoryRecords): string {
  const area = getSelectedSlabsArea(draft, records);
  return area > 0 ? roundTo(area, 2).toFixed(2) : "";
}

function withProcessedArea(
  section: FactorySectionId,
  draft: FactoryDraft,
  records: FactoryRecords
): FactoryDraft {
  if (section !== "processing") {
    return draft;
  }
  const processedArea = processedAreaText(draft, records);
  return {
    ...draft,
    lines: draft.lines.map((line) => ({
      ...line,
      values: { ...line.values, processedArea },
    })),
  };
}

function updateOperationValue(
  section: FactorySectionId,
  current: FactoryDraft,
  key: string,
  value: string,
  label: string | undefined,
  context: FactoryFormContext,
  editing: boolean,
  master: MasterData
): FactoryDraft {
  const [lineId, lineKey] = key.split("::");
  if (lineKey) {
    return {
      ...current,
      lines: current.lines.map((line) =>
        line.id === lineId
          ? {
              ...line,
              labels: withDraftLabel(line.labels, lineKey, value, label),
              values: updateRateIdentity(line.values, lineKey, value),
            }
          : line
      ),
    };
  }
  const resetSelection = shouldResetSelection(section, key);
  const { labels, values } = updateDraftValues(section, current, key, value, label, master);
  let lines = key === "lot" || (section === "receiving" && resetSelection) ? [] : current.lines;
  if (section === "processing" && key === "stage") {
    lines = resetIneligibleConsumables(lines, value, master);
  }
  return {
    ...current,
    id:
      section === "blocks" && !editing && (key === "quarry" || key === "marked")
        ? nextBlockCodeFromContext(context, values.quarry, values.marked, 0, master)
        : current.id,
    labels,
    lines,
    scrappedIds: resetSelection ? [] : current.scrappedIds,
    selectedIds: resetSelection ? [] : current.selectedIds,
    values,
  };
}

/**
 * `get_processing_form` names the line and each consumable instead of sending their ids; a draft
 * holds the ids the write sends, with the names kept as its display labels.
 */
function withProcessingMasterIds(draft: FactoryDraft, master: MasterData): FactoryDraft {
  const resolve = (records: MasterRecord[], value: string): string => {
    if (!value) return "";
    const byName = records.find((record) => record.values.name === value)?.id;
    if (byName) return byName;
    return records.some((record) => record.id === value) ? value : "";
  };
  return {
    ...draft,
    lines: draft.lines.map((line) => ({
      ...line,
      values: { ...line.values, item: resolve(master.stock, line.values.item) },
    })),
    values: { ...draft.values, machine: resolve(master.processing, draft.values.machine) },
  };
}

function restoreOperationDraft(
  section: FactorySectionId,
  draft: FactoryDraft,
  records: FactoryRecords,
  master: MasterData
): FactoryDraft {
  const initial = cloneData(draft);
  switch (section) {
    case "sawing":
    case "slabs":
      return migrateSlabDraft(initial);
    case "blocks":
      if (!Object.hasOwn(initial.values, "billedQuantity")) {
        initial.values.billedQuantity =
          initial.values.unit === "CBM" ? String(getBilledQuantity(initial.values)) : "";
      }
      break;
    case "receiving":
      initial.lines = getReceivingBlockLines(initial, records);
      break;
    case "pieces":
      initial.cuts = getDressingCuts(initial);
      break;
    case "processing":
      return withProcessingMasterIds(initial, master);
    default:
      break;
  }
  return initial;
}

function createOperationFormDraft({
  section,
  context,
  initialDraft,
  startingProcess,
  startingSlabIds,
  master,
}: FactoryOperationFormInput & { context: FactoryFormContext; master: MasterData }): FactoryDraft {
  const { records } = context;
  const initial = initialDraft
    ? restoreOperationDraft(section, initialDraft, records, master)
    : newFactoryDraftFromContext(section, context, master);
  if (section === "processing")
    return withStartingProcess(initial, initialDraft ? undefined : startingProcess, records);
  if (section === "lots" && !initialDraft && startingSlabIds) {
    const eligible = new Set(selectableRecords("lots", initial, records).map((slab) => slab.id));
    return { ...initial, selectedIds: startingSlabIds.filter((id) => eligible.has(id)) };
  }
  return section === "sales"
    ? prepareSaleMeasurements(prepareSaleCustomerDraft(initial, master.customers))
    : initial;
}

/**
 * Replays check sales and bookings against the customers this form can see: the booking list
 * (readable by every member) rather than the admin customer masters.
 */
function withBookingCustomers(master: MasterData, customers: BookingCustomer[]): MasterData {
  return {
    ...master,
    customers: customers.map((customer) => ({
      id: customer.customerId,
      values: { name: customer.name },
    })),
  };
}

export function useFactoryOperationForm(input: FactoryOperationFormInput) {
  const { context, section, initialDraft, onSave, master } = input;
  const userId = useSessionUserId();
  const { records } = context;
  // Replays check sales and bookings against the customers every member may read; a form whose
  // context carries them needs no extra read.
  const { data: bookingCustomers = [] } = useBookingCustomers(
    userId,
    context.customers === undefined
  );
  const customers = context.customers ?? bookingCustomers;
  const validationMaster = useMemo(
    () => withBookingCustomers(master, customers),
    [customers, master]
  );
  const { role } = useRole();
  // Frozen at mount: a create sets this while its next reference may still be unknown, either
  // because its read is pending or because it resumed a draft saved before that read landed. The
  // draft starts blank and the reference fills it once; a draft that already has an id keeps it.
  const [awaitingReference] = useState(
    () => input.awaitingReference === true && initialDraft === undefined
  );
  const {
    complete,
    draft: storedDraft,
    draftId,
    setDraft: setStoredDraft,
  } = useFormDraftState(() => {
    const created = createOperationFormDraft({ ...input, context, master });
    return awaitingReference ? { ...created, id: "" } : created;
  });
  // Only the blank id a still-loading read left is filled; a draft that already has a reference,
  // recovered or edited, keeps it.
  const reference = context.nextReference?.trim();
  const withReference = useCallback(
    (next: FactoryDraft): FactoryDraft =>
      awaitingReference && !next.id.trim() && reference ? { ...next, id: reference } : next,
    [awaitingReference, reference]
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
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const fields = getSectionFields(role, section, master);
  const hasEligibleBlock =
    section !== "pieces" ||
    Boolean(initialDraft) ||
    getFieldOptions({ key: "block", label: "Block", source: "dressing" }, records, master).length >
      0;
  const update = useCallback(
    (next: FactoryDraft) => {
      setDraft(withProcessedArea(section, next, records));
      setError(null);
    },
    [records, section, setDraft]
  );
  const updateValue = useCallback(
    (key: string, value: string, label?: string) => {
      setDraft((current) => {
        if (section === "pieces" && key === "block") {
          return initialDraft ? current : withDressingSource(current, value, records);
        }
        if (section === "sawing" && key === "piece") {
          return value === current.values.piece
            ? current
            : withSawingSource(current, value, records);
        }
        return updateOperationValue(
          section,
          current,
          key,
          value,
          label,
          context,
          Boolean(initialDraft),
          master
        );
      });
      setError(null);
    },
    [context, initialDraft, master, records, section, setDraft]
  );
  const updateNotes = useCallback(
    (event: ChangeEvent<HTMLTextAreaElement>) => updateValue("notes", event.target.value),
    [updateValue]
  );
  const updateLotImages = useCallback(
    (change: (images: LotImage[]) => LotImage[]) => {
      setDraft((current) => ({ ...current, lotImages: change(current.lotImages ?? []) }));
      setError(null);
    },
    [setDraft]
  );
  const updateCustomer = useCallback(
    (customerId: string | undefined) => {
      setDraft((current) => withSaleCustomer(current, customerId));
      setError(null);
    },
    [setDraft]
  );
  const updateCuts = useCallback(
    (cuts: FactoryLine[]) => {
      setDraft((current) => ({ ...current, cuts }));
      setError(null);
    },
    [setDraft]
  );
  const addLine = useCallback(() => {
    setDraft((current) => ({
      ...current,
      lines: [
        ...current.lines,
        {
          id: createRecordId(),
          values:
            section === "pieces"
              ? { height: "", length: "", width: "" }
              : { item: "", processedArea: processedAreaText(current, records) },
        },
      ],
    }));
    setError(null);
  }, [records, section, setDraft]);
  const removeLine = useCallback(
    (event: MouseEvent<HTMLElement>) => {
      const id = event.currentTarget.dataset.line;
      setDraft((current) => {
        if (section === "pieces" && current.inputDressingId && current.lines[0]?.id === id) {
          return current;
        }
        return { ...current, lines: current.lines.filter((line) => line.id !== id) };
      });
      setError(null);
    },
    [section, setDraft]
  );
  const createConsumableLine = useCallback(
    (record: MasterRecord) => {
      setDraft((current) => ({
        ...current,
        lines: [
          ...current.lines,
          {
            id: createRecordId(),
            labels: { item: record.values.name },
            values: {
              item: record.id,
              processedArea: processedAreaText(current, records),
            },
          },
        ],
      }));
      setError(null);
    },
    [records, setDraft]
  );
  const submit = useCallback(
    async (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      // The reference this create will be numbered from has not landed, so there is no id to
      // validate or send; the save button is disabled for the same reason.
      if (awaitingReference && !draft.id.trim()) {
        return;
      }
      const preparedDraft = prepareSectionDraft(
        role,
        section,
        input.prepareDraftForSubmit?.(draft) ?? draft,
        initialDraft
      );
      // Only the draft, master data and the source records this form read are checked here;
      // every rule that compares the draft with other records is refused by the server on save.
      const message = initialDraft
        ? validateFactoryRecordEditLocal(
            section,
            preparedDraft,
            context,
            initialDraft.id,
            validationMaster
          )
        : validateFactoryDraftLocal(section, preparedDraft, context, validationMaster);
      if (message) {
        setError(message);
        return;
      }
      setSubmitting(true);
      try {
        // The draft entry id is the create request id, so a retry after a lost response
        // resends the same key and cannot create a duplicate receipt. The form's own read also
        // names the uuids a write needs, e.g. the dressing entry a new piece was cut from.
        await onSave(preparedDraft, {
          ...(context.writeIds === undefined ? {} : { ids: context.writeIds }),
          requestId: draftId,
        });
        complete();
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : "Unable to save this record.");
      } finally {
        setSubmitting(false);
      }
    },
    [
      awaitingReference,
      complete,
      context,
      draft,
      draftId,
      initialDraft,
      input.prepareDraftForSubmit,
      validationMaster,
      onSave,
      role,
      section,
    ]
  );
  return {
    addLine,
    createConsumableLine,
    draft,
    error,
    fields,
    hasEligibleBlock,
    removeLine,
    role,
    submit,
    submitting,
    update,
    updateCustomer,
    updateCuts,
    updateLotImages,
    updateNotes,
    updateValue,
  };
}
