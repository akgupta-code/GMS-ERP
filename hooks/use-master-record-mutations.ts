"use client";

import { useCallback, useMemo } from "react";
import { useSessionUserId } from "@/components/providers/session-user-provider";
import { masterRecordToCarrierInput } from "@/lib/mappers/master-carrier";
import {
  masterRecordToConsumableEditInput,
  masterRecordToConsumableInput,
} from "@/lib/mappers/master-consumable";
import { masterRecordToCustomerInput } from "@/lib/mappers/master-customer";
import {
  masterRecordToDressingMachineEditInput,
  masterRecordToDressingMachineInput,
} from "@/lib/mappers/master-dressing-machine";
import { masterRecordToProcessingLineInput } from "@/lib/mappers/master-processing-line";
import { masterRecordToQuarryInput } from "@/lib/mappers/master-quarry";
import {
  masterRecordToSawingMachineEditInput,
  masterRecordToSawingMachineInput,
} from "@/lib/mappers/master-sawing-machine";
import {
  masterRecordToTransportRateEditInput,
  masterRecordToTransportRateInput,
} from "@/lib/mappers/master-transport-rate";
import {
  buildMasterRecord,
  type MasterCategory,
  type MasterRecord,
} from "@/lib/masters/master-data";
import { useDeleteCarrier } from "@/queries/carriers/use-delete-carrier";
import { useSaveCarrier } from "@/queries/carriers/use-save-carrier";
import { useDeleteConsumable } from "@/queries/consumables/use-delete-consumable";
import { useSaveConsumable } from "@/queries/consumables/use-save-consumable";
import { useDeleteCustomer } from "@/queries/customers/use-delete-customer";
import { useSaveCustomer } from "@/queries/customers/use-save-customer";
import { useDeleteDressingMachine } from "@/queries/dressing-machines/use-delete-dressing-machine";
import { useSaveDressingMachine } from "@/queries/dressing-machines/use-save-dressing-machine";
import { useDeleteProcessingLine } from "@/queries/processing-lines/use-delete-processing-line";
import { useSaveProcessingLine } from "@/queries/processing-lines/use-save-processing-line";
import { useDeleteQuarry } from "@/queries/quarries/use-delete-quarry";
import { useSaveQuarry } from "@/queries/quarries/use-save-quarry";
import { useDeleteSawingMachine } from "@/queries/sawing-machines/use-delete-sawing-machine";
import { useSaveSawingMachine } from "@/queries/sawing-machines/use-save-sawing-machine";
import { useDeleteTransportRate } from "@/queries/transport-rates/use-delete-transport-rate";
import { useSaveTransportRate } from "@/queries/transport-rates/use-save-transport-rate";
import type { MasterSavedRow, MasterSaveResult } from "@/types/master-data";
import { errorMessage } from "@/utils/error-message";

/** The noun each category's write failures name, as the per-category sources worded them. */
const writeNoun: Record<MasterCategory, string> = {
  carriers: "Carrier",
  contractors: "Contractor",
  customers: "Customer",
  dressing: "Dressing machine",
  power: "Power cost",
  processing: "Processing line",
  quarries: "Quarry",
  sawing: "Sawing machine",
  stock: "Consumable",
  transport: "Transport rate",
};

/** A create that returns only its id: no version to carry back. */
function idOnly(id: string): MasterSavedRow {
  return { id, version: null };
}

interface MasterRecordMutations {
  remove: (record: MasterRecord) => Promise<string | null>;
  /**
   * Saves the edited record. `original` is the row it was opened from: its version addresses the
   * update and its colour ids match names the user did not change.
   */
  save: (record: MasterRecord, original?: MasterRecord) => Promise<MasterSaveResult>;
}

/**
 * A master category's writes. The row a master table read already carries the version a save or
 * delete addresses, so no list is read; every mutation invalidates the reads its write can change
 * through `queries/invalidation.ts`. Checks that compare the record with the saved rows — duplicate
 * names, a locked identity, an in-use colour — run on the server, which answers with its message.
 */
export function useMasterRecordMutations(category: MasterCategory): MasterRecordMutations {
  const userId = useSessionUserId();
  // Every category's mutations are read up front because a hook cannot be called conditionally;
  // a mutation subscribes to nothing until it runs, so an unused one costs a wrapper.
  const saveCarrier = useSaveCarrier(userId).mutateAsync;
  const deleteCarrier = useDeleteCarrier(userId).mutateAsync;
  const saveConsumable = useSaveConsumable(userId).mutateAsync;
  const deleteConsumable = useDeleteConsumable(userId).mutateAsync;
  const saveCustomer = useSaveCustomer(userId).mutateAsync;
  const deleteCustomer = useDeleteCustomer(userId).mutateAsync;
  const saveDressing = useSaveDressingMachine(userId).mutateAsync;
  const deleteDressing = useDeleteDressingMachine(userId).mutateAsync;
  const saveProcessing = useSaveProcessingLine(userId).mutateAsync;
  const deleteProcessing = useDeleteProcessingLine(userId).mutateAsync;
  const saveQuarry = useSaveQuarry(userId).mutateAsync;
  const deleteQuarry = useDeleteQuarry(userId).mutateAsync;
  const saveSawing = useSaveSawingMachine(userId).mutateAsync;
  const deleteSawing = useDeleteSawingMachine(userId).mutateAsync;
  const saveTransport = useSaveTransportRate(userId).mutateAsync;
  const deleteTransport = useDeleteTransportRate(userId).mutateAsync;

  /**
   * Writes one record through its category's create, or its edit when `original` is set, and
   * returns the saved row: its id, and for an edit the version it moved to.
   * An edit names the row it read and sends its edit input.
   */
  const writeRecord = useCallback(
    (values: MasterRecord, original: MasterRecord | undefined): Promise<MasterSavedRow> => {
      switch (category) {
        case "carriers":
          return saveCarrier({
            id: original?.id ?? null,
            values: masterRecordToCarrierInput(values, original),
          }).then(idOnly);
        case "stock":
          return original
            ? saveConsumable({
                id: original.id,
                values: masterRecordToConsumableEditInput(values, original),
              })
            : saveConsumable({ id: null, values: masterRecordToConsumableInput(values) });
        case "customers":
          return saveCustomer({
            id: original?.id ?? null,
            values: masterRecordToCustomerInput(values, original),
          }).then(idOnly);
        case "dressing":
          return original
            ? saveDressing({
                id: original.id,
                values: masterRecordToDressingMachineEditInput(values, original),
              })
            : saveDressing({ id: null, values: masterRecordToDressingMachineInput(values) });
        case "processing":
          return saveProcessing({
            id: original?.id ?? null,
            values: masterRecordToProcessingLineInput(values, original),
          }).then(idOnly);
        case "quarries":
          return saveQuarry({
            id: original?.id ?? null,
            values: masterRecordToQuarryInput(values, original),
          }).then(idOnly);
        case "sawing":
          return original
            ? saveSawing({
                id: original.id,
                values: masterRecordToSawingMachineEditInput(values, original),
              })
            : saveSawing({ id: null, values: masterRecordToSawingMachineInput(values) });
        case "transport":
          return original
            ? saveTransport({
                id: original.id,
                values: masterRecordToTransportRateEditInput(values, original),
              })
            : saveTransport({ id: null, values: masterRecordToTransportRateInput(values) });
        default:
          return Promise.reject(new Error("Use the contractor form to maintain contractors."));
      }
    },
    [
      category,
      saveCarrier,
      saveConsumable,
      saveCustomer,
      saveDressing,
      saveProcessing,
      saveQuarry,
      saveSawing,
      saveTransport,
    ]
  );

  const save = useCallback(
    async (record: MasterRecord, original?: MasterRecord): Promise<MasterSaveResult> => {
      const built = buildMasterRecord(category, record, original !== undefined);
      if ("error" in built) {
        return { error: built.error };
      }
      try {
        const saved = await writeRecord(built.record, original);
        return {
          record: {
            ...built.record,
            id: original ? record.id : saved.id,
            version: saved.version ?? built.record.version,
          },
        };
      } catch (cause) {
        return { error: errorMessage(cause, `${writeNoun[category]} could not be saved.`) };
      }
    },
    [category, writeRecord]
  );

  const remove = useCallback(
    async (record: MasterRecord): Promise<string | null> => {
      if (category === "contractors") {
        return "Use the contractor list to archive or delete a contractor.";
      }
      const noun = writeNoun[category];
      const { id, version } = record;
      if (version === undefined) {
        return "Reload this page and try again.";
      }
      try {
        switch (category) {
          case "carriers":
            await deleteCarrier({ id, version });
            break;
          case "stock":
            await deleteConsumable({ id, version });
            break;
          case "customers":
            await deleteCustomer({ id, version });
            break;
          case "dressing":
            await deleteDressing({ id, version });
            break;
          case "processing":
            await deleteProcessing({ id, version });
            break;
          case "quarries":
            await deleteQuarry({ id, version });
            break;
          case "sawing":
            await deleteSawing({ id, version });
            break;
          default:
            await deleteTransport({ id, version });
        }
        return null;
      } catch (cause) {
        return errorMessage(cause, `${noun} could not be deleted.`);
      }
    },
    [
      category,
      deleteCarrier,
      deleteConsumable,
      deleteCustomer,
      deleteDressing,
      deleteProcessing,
      deleteQuarry,
      deleteSawing,
      deleteTransport,
    ]
  );

  return useMemo(() => ({ remove, save }), [remove, save]);
}
