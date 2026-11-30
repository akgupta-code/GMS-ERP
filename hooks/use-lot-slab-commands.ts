"use client";

import { useCallback, useMemo } from "react";
import { useSessionUserId } from "@/components/providers/session-user-provider";
import { useWriteFailure } from "@/hooks/use-write-failure";
import { createRecordId } from "@/lib/factory/create-record-id";
import { unknownLotSlabsError, unknownLotTransferError } from "@/lib/factory/write-errors";
import { requireWriteTarget } from "@/lib/factory/write-payloads";
import { useAddLotSlabs } from "@/queries/lots/use-add-lot-slabs";
import { useTransferLotSlabs } from "@/queries/lots/use-transfer-lot-slabs";
import type {
  LotSlabAddInput,
  LotSlabAddResult,
  LotSlabTransferInput,
  LotSlabTransferResult,
} from "@/types/factory-writes";

/** The lot membership commands; the workspace owns the toast. */
export function useLotSlabCommands() {
  const userId = useSessionUserId();
  const writeFailure = useWriteFailure();
  const addLotSlabsMutation = useAddLotSlabs(userId);
  const transferLotSlabsMutation = useTransferLotSlabs(userId);

  /** Add slabs to an existing lot. */
  const addLotSlabs = useCallback(
    async ({
      lotCode: _lotCode,
      requestId,
      slabCodes,
      target: writeTarget,
    }: LotSlabAddInput): Promise<LotSlabAddResult> => {
      const target = requireWriteTarget(
        writeTarget,
        "This lot no longer exists. Reload and try again."
      );
      try {
        const result = await addLotSlabsMutation.mutateAsync({
          input: { requestId: requestId ?? createRecordId(), slabCodes },
          lotId: target.recordId,
        });
        return { lotCode: result.lotCode };
      } catch (error) {
        throw await writeFailure(error, unknownLotSlabsError, "lotSlabs");
      }
    },
    [addLotSlabsMutation, writeFailure]
  );

  /** Move slabs between lots. */
  const transferLotSlabs = useCallback(
    async ({
      destination: destinationTarget,
      destinationCode: _destinationCode,
      requestId,
      slabCodes,
      source: sourceTarget,
      sourceCode: _sourceCode,
    }: LotSlabTransferInput): Promise<LotSlabTransferResult> => {
      const source = requireWriteTarget(
        sourceTarget,
        "This lot no longer exists. Reload and try again."
      );
      const destination = requireWriteTarget(
        destinationTarget,
        "This lot no longer exists. Reload and try again."
      );
      try {
        const result = await transferLotSlabsMutation.mutateAsync({
          input: {
            destinationLotId: destination.recordId,
            requestId: requestId ?? createRecordId(),
            slabCodes,
          },
          lotId: source.recordId,
        });
        return { destinationCode: result.destinationCode, sourceCode: result.sourceCode };
      } catch (error) {
        throw await writeFailure(error, unknownLotTransferError, "lotSlabs");
      }
    },
    [transferLotSlabsMutation, writeFailure]
  );

  return useMemo(() => ({ addLotSlabs, transferLotSlabs }), [addLotSlabs, transferLotSlabs]);
}
