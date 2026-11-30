"use client";

import { useCallback, useState } from "react";
import { useSessionUserId } from "@/components/providers/session-user-provider";
import { toast } from "@/components/ui/toast";
import { useCommandRequestId } from "@/hooks/use-command-request-id";
import { useWriteFailure } from "@/hooks/use-write-failure";
import { unknownScrapError } from "@/lib/factory/write-errors";
import { scrapCommandInput } from "@/lib/factory/write-payloads";
import { useRecordScrap } from "@/queries/scrap/use-record-scrap";
import type { SlabScrapRecordInput, SlabScrapRecordResult } from "@/types/factory-writes";
import type { SlabScrapInput } from "@/types/slab-scrap";
import { pluralize } from "@/utils/pluralize";

export function useSlabScrap() {
  const userId = useSessionUserId();
  const writeFailure = useWriteFailure();
  const recordScrapMutation = useRecordScrap(userId);
  const { complete, requestIdFor } = useCommandRequestId();
  const recordSlabScrap = useCallback(
    async (input: SlabScrapRecordInput): Promise<SlabScrapRecordResult> => {
      try {
        const result = await recordScrapMutation.mutateAsync(scrapCommandInput(input));
        return { scrapCode: result.scrapCode };
      } catch (error) {
        throw await writeFailure(error, unknownScrapError, "scrap");
      }
    },
    [recordScrapMutation, writeFailure]
  );
  const [open, setOpen] = useState(false);
  const openScrap = useCallback(() => setOpen(true), []);
  const save = useCallback(
    async (input: SlabScrapInput) => {
      await recordSlabScrap({
        reason: input.reason,
        // One id per command: a retry of the same selection and reason reuses it, so the server
        // can return the entry it already recorded instead of scrapping the slabs twice.
        requestId: requestIdFor(JSON.stringify([input.selectedIds, input.reason])),
        selectedIds: input.selectedIds,
      });
      complete();
      setOpen(false);
      toast.add({
        title: `${pluralize(input.selectedIds.length, "slab")} moved to Scrap Inventory`,
        type: "success",
      });
    },
    [complete, recordSlabScrap, requestIdFor]
  );
  return { onOpenChange: setOpen, onSave: save, open, openScrap };
}
