"use client";

import { useCallback, useMemo } from "react";
import { useSessionUserId } from "@/components/providers/session-user-provider";
import { masterRecordToCarrierInput } from "@/lib/mappers/master-carrier";
import { masterRecordToConsumableInput } from "@/lib/mappers/master-consumable";
import { masterRecordToCustomerInput } from "@/lib/mappers/master-customer";
import { masterRecordToDressingMachineInput } from "@/lib/mappers/master-dressing-machine";
import { masterRecordToProcessingLineInput } from "@/lib/mappers/master-processing-line";
import { masterRecordToQuarryInput } from "@/lib/mappers/master-quarry";
import { masterRecordToSawingMachineInput } from "@/lib/mappers/master-sawing-machine";
import { masterRecordToTransportRateInput } from "@/lib/mappers/master-transport-rate";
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
import type { MasterSaveResult } from "@/types/master-data";
import { errorMessage } from "@/utils/error-message";

/** The noun each category's write failures name, as the per-category sources worded them. */
const writeNoun: Record<MasterCategory, string> = {
  carriers: "Carrier",
  contractors: "Contractor",
  customers: "Customer",
  dressing: "Dressing machine",
  processing: "Processing line",
  quarries: "Quarry",
  sawing: "Sawing machine",
  stock: "Consumable",
  transport: "Transport rate",
};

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

  const save = useCallback(
    async (record: MasterRecord, original?: MasterRecord): Promise<MasterSaveResult> => {
      const built = buildMasterRecord(category, record);
      if ("error" in built) {
        return { error: built.error };
      }
      const values = built.record;
      const existing = original !== undefined;
      const id = existing ? record.id : null;
      try {
        let savedId: string;
        switch (category) {
          case "carriers":
            savedId = await saveCarrier({
              id,
              values: masterRecordToCarrierInput(values, original),
            });
            break;
          case "stock":
            savedId = await saveConsumable({
              id,
              values: masterRecordToConsumableInput(values, original),
            });
            break;
          case "customers":
            savedId = await saveCustomer({
              id,
              values: masterRecordToCustomerInput(values, original),
            });
            break;
          case "dressing":
            savedId = await saveDressing({
              id,
              values: masterRecordToDressingMachineInput(values, original),
            });
            break;
          case "processing":
            savedId = await saveProcessing({
              id,
              values: masterRecordToProcessingLineInput(values, original),
            });
            break;
          case "quarries":
            savedId = await saveQuarry({
              id,
              values: masterRecordToQuarryInput(values, original),
            });
            break;
          case "sawing":
            savedId = await saveSawing({
              id,
              values: masterRecordToSawingMachineInput(values, original),
            });
            break;
          case "transport":
            savedId = await saveTransport({
              id,
              values: masterRecordToTransportRateInput(values, original),
            });
            break;
          default:
            return { error: "Use the contractor form to maintain contractors." };
        }
        return { record: { ...values, id: existing ? record.id : savedId } };
      } catch (cause) {
        return { error: errorMessage(cause, `${writeNoun[category]} could not be saved.`) };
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
