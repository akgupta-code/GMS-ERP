"use client";

import { useCallback, useMemo } from "react";
import { useSessionUserId } from "@/components/providers/session-user-provider";
import { useWriteFailure } from "@/hooks/use-write-failure";
import { createRecordId } from "@/lib/factory/create-record-id";
import {
  unknownDressingError,
  unknownLotError,
  unknownProcessingError,
  unknownPurchaseError,
  unknownReceiptError,
  unknownSawingError,
  unknownSlabError,
} from "@/lib/factory/write-errors";
import {
  draftText,
  dressingSaveBase,
  lotSaveBase,
  processingSaveBase,
  requireWriteTarget,
  sawingSaveBase,
} from "@/lib/factory/write-payloads";
import type { DressingCreateInput, DressingUpdateInput } from "@/lib/validations/dressing-input";
import type {
  ProcessingCreateInput,
  ProcessingUpdateInput,
} from "@/lib/validations/processing-input";
import type { PurchaseCreateInput, PurchaseUpdateInput } from "@/lib/validations/purchase-input";
import type {
  SawingCreateInput,
  SawingUpdateInput,
  SlabUpdateInput,
} from "@/lib/validations/sawing-input";
import { useCreateDressing } from "@/queries/dressing/use-create-dressing";
import { useUpdateDressing } from "@/queries/dressing/use-update-dressing";
import { useCreateLot } from "@/queries/lots/use-create-lot";
import { useUpdateLot } from "@/queries/lots/use-update-lot";
import { useCreateProcessing } from "@/queries/processing/use-create-processing";
import { useUpdateProcessing } from "@/queries/processing/use-update-processing";
import { useCreatePurchase } from "@/queries/purchases/use-create-purchase";
import { useUpdatePurchase } from "@/queries/purchases/use-update-purchase";
import { useCreateReceipt } from "@/queries/receipts/use-create-receipt";
import { useUpdateReceipt } from "@/queries/receipts/use-update-receipt";
import { useCreateSawing } from "@/queries/sawing/use-create-sawing";
import { useUpdateSawing } from "@/queries/sawing/use-update-sawing";
import { useUpdateSlab } from "@/queries/slabs/use-update-slab";
import type { FactoryRecordSaveInput, FactoryRecordSaveResult } from "@/types/factory-writes";

/** Maps each section's draft onto its API payload and sends the write. */
export function useSaveFactoryRecord() {
  const userId = useSessionUserId();
  const writeFailure = useWriteFailure();
  const createPurchase = useCreatePurchase(userId);
  const updatePurchase = useUpdatePurchase(userId);
  const createReceipt = useCreateReceipt(userId);
  const updateReceipt = useUpdateReceipt(userId);
  const createDressing = useCreateDressing(userId);
  const updateDressingEntry = useUpdateDressing(userId);
  const createSawingJob = useCreateSawing(userId);
  const updateSawingJob = useUpdateSawing(userId);
  const updateSlabRecord = useUpdateSlab(userId);
  const createProcessingEntry = useCreateProcessing(userId);
  const updateProcessingEntry = useUpdateProcessing(userId);
  const createLotMutation = useCreateLot(userId);
  const updateLotMutation = useUpdateLot(userId);

  // An edit saves the whole purchase: the shared details once, then every block's own price and,
  // for CBM, its billed quantity. The pricing method belongs to the purchase, so it applies to all.
  const updateBlock = useCallback(
    async ({
      draft,
      editingId,
      target: writeTarget,
    }: FactoryRecordSaveInput): Promise<FactoryRecordSaveResult> => {
      if (!editingId) throw new Error("Select a block to edit.");
      const target = requireWriteTarget(
        writeTarget,
        "This purchase no longer exists. Reload and try again."
      );
      const { colour, quarry } = draft.values;
      if (!(colour && quarry)) {
        throw new Error("Select a quarry and colour from Master data.");
      }
      const shared = {
        colourId: colour,
        expectedVersion: target.expectedVersion,
        marked: draft.values.marked,
        notes: draft.values.notes,
      };
      const input: PurchaseUpdateInput =
        draft.values.unit === "CBM"
          ? {
              ...shared,
              blocks: draft.lines.map((line) => ({
                billedQuantity: line.values.billedQuantity,
                blockCode: line.id,
                price: line.values.price,
              })),
              unit: "CBM",
            }
          : {
              ...shared,
              blocks: draft.lines.map((line) => ({
                blockCode: line.id,
                price: line.values.price,
              })),
              unit: "Lump sum",
            };
      try {
        const result = await updatePurchase.mutateAsync({ input, purchaseId: target.recordId });
        return { purchaseId: `PUR-${result.purchaseNumber}`, selectedId: editingId };
      } catch (error) {
        throw await writeFailure(error, unknownPurchaseError, "purchase");
      }
    },
    [updatePurchase, writeFailure]
  );

  const createBatch = useCallback(
    async ({ draft, requestId }: FactoryRecordSaveInput): Promise<FactoryRecordSaveResult> => {
      const { colour, quarry } = draft.values;
      if (!(colour && quarry)) {
        throw new Error("Select a quarry and colour from Master data.");
      }
      const base = {
        colourId: colour,
        marked: draft.values.marked,
        notes: draft.values.notes,
        quarryId: quarry,
        requestId: requestId ?? createRecordId(),
      };
      const input: PurchaseCreateInput =
        draft.values.unit === "CBM"
          ? {
              ...base,
              lines: draft.lines.map((line) => ({
                billedQuantity: line.values.billedQuantity,
                price: line.values.price,
              })),
              unit: "CBM",
            }
          : {
              ...base,
              lines: draft.lines.map((line) => ({ price: line.values.price })),
              unit: "Lump sum",
            };
      try {
        const result = await createPurchase.mutateAsync(input);
        return { purchaseId: `PUR-${result.purchaseNumber}`, selectedId: null };
      } catch (error) {
        throw await writeFailure(error, unknownPurchaseError, "purchase");
      }
    },
    [createPurchase, writeFailure]
  );

  const saveReceipt = useCallback(
    async ({
      draft,
      editingId,
      requestId,
      target: writeTarget,
    }: FactoryRecordSaveInput): Promise<FactoryRecordSaveResult> => {
      const quarryId = draft.values.quarry;
      const carrierId = draft.values.carrier;
      if (!quarryId) throw new Error("Select an available source quarry.");
      if (!carrierId) throw new Error("Select an available carrier.");
      const lines = draft.selectedIds.map((blockCode) => {
        const line = draft.lines.find((item) => item.id === blockCode);
        return {
          blockCode,
          height: line?.values.height ?? "",
          length: line?.values.length ?? "",
          width: line?.values.width ?? "",
        };
      });
      const base = {
        carrierId,
        lines,
        notes: draftText(draft.values, "notes"),
        quarryId,
        receivedAt: draft.values.received,
        vehicleNo: draftText(draft.values, "vehicleNo"),
      };
      try {
        if (editingId) {
          const target = requireWriteTarget(
            writeTarget,
            "This receipt no longer exists. Reload and try again."
          );
          const result = await updateReceipt.mutateAsync({
            input: { ...base, expectedVersion: target.expectedVersion },
            receiptId: target.recordId,
          });
          return { purchaseId: null, selectedId: result.receiptCode };
        }
        const result = await createReceipt.mutateAsync({
          ...base,
          requestId: requestId ?? createRecordId(),
        });
        return { purchaseId: null, selectedId: `RCV-${result.receiptNumber}` };
      } catch (error) {
        throw await writeFailure(error, unknownReceiptError, "receipt");
      }
    },
    [createReceipt, updateReceipt, writeFailure]
  );

  const saveDressing = useCallback(
    async ({
      draft,
      editingId,
      ids,
      requestId,
      target: writeTarget,
    }: FactoryRecordSaveInput): Promise<FactoryRecordSaveResult> => {
      const base = dressingSaveBase(draft, ids);
      try {
        if (editingId) {
          const target = requireWriteTarget(
            writeTarget,
            "This dressing entry no longer exists. Reload and try again."
          );
          const result = await updateDressingEntry.mutateAsync({
            dressingId: target.recordId,
            input: { ...base, expectedVersion: target.expectedVersion } as DressingUpdateInput,
          });
          return { purchaseId: null, selectedId: result.dressingCode };
        }
        const result = await createDressing.mutateAsync({
          ...base,
          requestId: requestId ?? createRecordId(),
        } as DressingCreateInput);
        return { purchaseId: null, selectedId: result.dressingCode };
      } catch (error) {
        throw await writeFailure(error, unknownDressingError, "dressing");
      }
    },
    [createDressing, updateDressingEntry, writeFailure]
  );

  const saveSawing = useCallback(
    async ({
      draft,
      editingId,
      requestId,
      target: writeTarget,
    }: FactoryRecordSaveInput): Promise<FactoryRecordSaveResult> => {
      const base = sawingSaveBase(draft);
      try {
        if (editingId) {
          const target = requireWriteTarget(
            writeTarget,
            "This sawing job no longer exists. Reload and try again."
          );
          const result = await updateSawingJob.mutateAsync({
            input: { ...base, expectedVersion: target.expectedVersion } as SawingUpdateInput,
            sawingId: target.recordId,
          });
          return { purchaseId: null, selectedId: result.sawingCode };
        }
        const result = await createSawingJob.mutateAsync({
          ...base,
          requestId: requestId ?? createRecordId(),
        } as SawingCreateInput);
        return { purchaseId: null, selectedId: result.sawingCode };
      } catch (error) {
        throw await writeFailure(error, unknownSawingError, "sawing");
      }
    },
    [createSawingJob, updateSawingJob, writeFailure]
  );

  const saveSlab = useCallback(
    async ({
      draft,
      editingId,
      target: writeTarget,
    }: FactoryRecordSaveInput): Promise<FactoryRecordSaveResult> => {
      // A slab cannot be created here: every slab belongs to a sawing job's output.
      if (!editingId) return { purchaseId: null, selectedId: draft.id };
      const target = requireWriteTarget(
        writeTarget,
        "This slab no longer exists. Reload and try again."
      );
      try {
        const result = await updateSlabRecord.mutateAsync({
          input: {
            expectedVersion: target.expectedVersion,
            length: draft.values.length,
            notes: draftText(draft.values, "notes"),
            thickness: draft.values.thickness,
            // A slab's height is stored under the shared `width` key.
            width: draft.values.width,
          } as SlabUpdateInput,
          slabId: target.recordId,
        });
        return { purchaseId: null, selectedId: result.code };
      } catch (error) {
        throw await writeFailure(error, unknownSlabError, "slab");
      }
    },
    [updateSlabRecord, writeFailure]
  );

  const saveProcessing = useCallback(
    async ({
      draft,
      editingId,
      requestId,
      target: writeTarget,
    }: FactoryRecordSaveInput): Promise<FactoryRecordSaveResult> => {
      const base = processingSaveBase(draft);
      try {
        if (editingId) {
          const target = requireWriteTarget(
            writeTarget,
            "This processing entry no longer exists. Reload and try again."
          );
          const result = await updateProcessingEntry.mutateAsync({
            input: { ...base, expectedVersion: target.expectedVersion } as ProcessingUpdateInput,
            processingId: target.recordId,
          });
          return { purchaseId: null, selectedId: result.processingCode };
        }
        const result = await createProcessingEntry.mutateAsync({
          ...base,
          requestId: requestId ?? createRecordId(),
        } as ProcessingCreateInput);
        return { purchaseId: null, selectedId: result.processingCode };
      } catch (error) {
        throw await writeFailure(error, unknownProcessingError, "processing");
      }
    },
    [createProcessingEntry, updateProcessingEntry, writeFailure]
  );

  const saveLot = useCallback(
    async ({
      draft,
      editingId,
      requestId,
      target: writeTarget,
    }: FactoryRecordSaveInput): Promise<FactoryRecordSaveResult> => {
      const base = lotSaveBase(draft);
      try {
        if (editingId) {
          const target = requireWriteTarget(
            writeTarget,
            "This lot no longer exists. Reload and try again."
          );
          const result = await updateLotMutation.mutateAsync({
            input: { ...base, expectedVersion: target.expectedVersion },
            lotId: target.recordId,
          });
          return { purchaseId: null, selectedId: result.lotCode };
        }
        const result = await createLotMutation.mutateAsync({
          ...base,
          requestId: requestId ?? createRecordId(),
        });
        return { purchaseId: null, selectedId: result.lotCode };
      } catch (error) {
        throw await writeFailure(error, unknownLotError, "lot");
      }
    },
    [createLotMutation, updateLotMutation, writeFailure]
  );

  const save = useCallback(
    (input: FactoryRecordSaveInput) => {
      if (input.section === "receiving") return saveReceipt(input);
      if (input.section === "pieces") return saveDressing(input);
      if (input.section === "sawing") return saveSawing(input);
      if (input.section === "slabs") return saveSlab(input);
      if (input.section === "processing") return saveProcessing(input);
      if (input.section === "lots") return saveLot(input);
      if (input.section !== "blocks") {
        return Promise.reject(new Error("This stage is not connected yet."));
      }
      return input.editingId ? updateBlock(input) : createBatch(input);
    },
    [
      createBatch,
      saveDressing,
      saveLot,
      saveProcessing,
      saveReceipt,
      saveSawing,
      saveSlab,
      updateBlock,
    ]
  );

  return useMemo(() => ({ save }), [save]);
}
