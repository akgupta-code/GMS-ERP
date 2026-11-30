"use client";

import type { QueryClient } from "@tanstack/react-query";
import { useQueryClient } from "@tanstack/react-query";
import { useMemo } from "react";
import { fetchBlockFormContext } from "@/fetchers/purchases";
import { fetchReceivingFormContext } from "@/fetchers/receipts";
import { ApiError } from "@/lib/api-utils";
import type { FactorySectionId } from "@/lib/factory/data";
import { canEditFactoryRecord } from "@/lib/factory/factory-operations";
import { createFactoryFormContext, formRecords } from "@/lib/factory/form-context";
import type { FormDraftEntry } from "@/lib/validations/form-drafts";
import { blockFormKeys } from "@/queries/purchases/keys";
import { receivingFormKeys } from "@/queries/receipts/keys";
import type { FactoryEditRecord, FactoryEditSource } from "@/types/factory-edit-record";
import type { FactoryFormContextInput } from "@/types/factory-form-context";
import { formDraftResumeError } from "@/utils/form-drafts";

/** One row's read: the query it fills, which the open form shares, and the fetch behind it. */
interface RowRead {
  fetch: (signal: AbortSignal) => Promise<FactoryFormContextInput>;
  queryKey: readonly unknown[];
}

/**
 * The edit source a factory section answers from its form-context read: the saved draft comes from
 * the rows that read mapped, and the write target from the `edit` row the route filled. A row the
 * read does not know reads as absent, so a missing record keeps today's message. The section's
 * writes invalidate the read's key, so a save after a write carries the current version.
 */
function formContextEditSource(
  queryClient: QueryClient,
  section: FactorySectionId,
  rowRead: (reference: string) => RowRead
): FactoryEditSource {
  const read = async (reference: string) => {
    const { fetch, queryKey } = rowRead(reference);
    try {
      return createFactoryFormContext(
        await queryClient.fetchQuery({ queryFn: ({ signal }) => fetch(signal), queryKey })
      );
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) return null;
      throw error;
    }
  };
  return {
    async load(reference) {
      const context = await read(reference);
      const record = context?.records[section].find((item) => item.id === reference);
      if (!(context && record?.operation)) return null;
      return {
        canEdit: canEditFactoryRecord(section, record, context.records),
        draft: record.operation,
        reference,
        ...(context.edit?.target === undefined ? {} : { target: context.edit.target }),
      } satisfies FactoryEditRecord;
    },
    async resumeError(entry: FormDraftEntry) {
      // A draft with no source row carries no snapshot to compare, so the role rule answers it.
      if (!entry.sourceId) return formDraftResumeError(entry, formRecords());
      const context = await read(entry.sourceId);
      return formDraftResumeError(entry, context?.records ?? formRecords());
    },
  };
}

/** The block purchase edit's source: one block's own purchase row, receipt line and status. */
export function useBlockPurchaseEditSource(userId: string): FactoryEditSource {
  const queryClient = useQueryClient();
  return useMemo(
    () =>
      formContextEditSource(queryClient, "blocks", (blockCode) => ({
        fetch: (signal) => fetchBlockFormContext(userId, blockCode, signal),
        queryKey: blockFormKeys.block(userId, blockCode),
      })),
    [queryClient, userId]
  );
}

/** The receipt edit's source: the receipt's own lines, so the editor reads its draft and target. */
export function useReceivingEditSource(userId: string): FactoryEditSource {
  const queryClient = useQueryClient();
  return useMemo(
    () =>
      formContextEditSource(queryClient, "receiving", (receiptCode) => ({
        fetch: (signal) => fetchReceivingFormContext(userId, [], receiptCode, signal),
        queryKey: receivingFormKeys.read(userId, [], receiptCode),
      })),
    [queryClient, userId]
  );
}
