"use client";

import type { QueryClient } from "@tanstack/react-query";
import { useQueryClient } from "@tanstack/react-query";
import { useMemo } from "react";
import { QUERY_STALE_TIME_MS } from "@/constants/query-cache";
import {
  fetchPurchaseEdit,
  fetchPurchaseEditByBlock,
  fetchPurchaseFormContext,
} from "@/fetchers/purchases";
import { fetchReceivingFormContext } from "@/fetchers/receipts";
import { ApiError } from "@/lib/api-utils";
import type { FactorySectionId } from "@/lib/factory/data";
import { canEditFactoryRecord } from "@/lib/factory/factory-operations";
import { createFactoryFormContext, formRecords } from "@/lib/factory/form-context";
import { purchaseEditDraft } from "@/lib/factory/purchase-batches";
import type { FormDraftEntry } from "@/lib/validations/form-drafts";
import { EDIT_READ_STALE_TIME_MS } from "@/queries/edit-read";
import { cachedPurchaseId } from "@/queries/purchases/cached-purchase-id";
import { purchaseEditKeys, purchaseFormKeys } from "@/queries/purchases/keys";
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
 * writes invalidate the read's key, so a save after a write carries the current version. `load`
 * reuses a read inside the edit window, which a row menu may have started; a resume check reads at
 * the app's stale time, as it always has.
 */
function formContextEditSource(
  queryClient: QueryClient,
  section: FactorySectionId,
  rowRead: (reference: string) => RowRead
): FactoryEditSource {
  const read = async (reference: string, staleTime: number) => {
    const { fetch, queryKey } = rowRead(reference);
    try {
      return createFactoryFormContext(
        await queryClient.fetchQuery({
          queryFn: ({ signal }) => fetch(signal),
          queryKey,
          staleTime,
        })
      );
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) return null;
      throw error;
    }
  };
  return {
    async load(reference) {
      const context = await read(reference, EDIT_READ_STALE_TIME_MS);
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
      const context = await read(entry.sourceId, QUERY_STALE_TIME_MS);
      return formDraftResumeError(entry, context?.records ?? formRecords());
    },
  };
}

/**
 * The block purchase edit's source: the whole purchase the block belongs to. The list rows name the
 * purchase, so an edit opened from the list reads it at once. A block the list does not hold (a
 * direct link or a reload) reads its purchase by the block code in one request, and seeds the same
 * purchase cache entry the list path reads. The quarry list the form validates against loads
 * alongside the purchase; the route's loading overlay waits for both, as the form's own read is the
 * same query.
 */
export function useBlockPurchaseEditSource(userId: string): FactoryEditSource {
  const queryClient = useQueryClient();
  return useMemo(() => {
    const readPurchaseByBlock = async (blockCode: string) => {
      try {
        const purchase = await queryClient.fetchQuery({
          queryFn: ({ signal }) => fetchPurchaseEditByBlock(userId, blockCode, signal),
          queryKey: purchaseEditKeys.block(userId, blockCode),
          staleTime: EDIT_READ_STALE_TIME_MS,
        });
        queryClient.setQueryData(purchaseEditKeys.purchase(userId, purchase.id), purchase);
        return purchase;
      } catch (error) {
        if (error instanceof ApiError && error.status === 404) return null;
        throw error;
      }
    };
    const load = async (reference: string): Promise<FactoryEditRecord | null> => {
      // The form's quarry list starts with the purchase, not after it; the overlay waits for both,
      // and the form's own read joins this request.
      queryClient.prefetchQuery({
        queryFn: ({ signal }) => fetchPurchaseFormContext(userId, signal),
        queryKey: purchaseFormKeys.current(userId),
      });
      const purchaseId = cachedPurchaseId(queryClient, userId, reference);
      const purchase =
        purchaseId === undefined
          ? await readPurchaseByBlock(reference)
          : await queryClient.fetchQuery({
              queryFn: ({ signal }) => fetchPurchaseEdit(userId, purchaseId, signal),
              queryKey: purchaseEditKeys.purchase(userId, purchaseId),
              staleTime: EDIT_READ_STALE_TIME_MS,
            });
      if (purchase === null) return null;
      return {
        canEdit: true,
        draft: purchaseEditDraft(purchase),
        reference,
        target: { expectedVersion: purchase.version, recordId: purchase.id },
      };
    };
    return {
      load,
      async resumeError(entry: FormDraftEntry) {
        // The source snapshot is the batch's draft, so the record it is compared with is the batch.
        if (!entry.sourceId) return formDraftResumeError(entry, formRecords());
        const record = await load(entry.sourceId);
        const blocks = record
          ? [
              {
                date: "",
                id: record.reference,
                material: "",
                operation: record.draft,
                party: "",
                quantity: "",
                related: "",
              },
            ]
          : [];
        return formDraftResumeError(entry, formRecords({ blocks }));
      },
    };
  }, [queryClient, userId]);
}

/**
 * The receipt edit's source: the receipt's own lines, so the editor reads its draft and target. The
 * form reads its block context under the receipt's selected blocks, a key only the saved draft
 * names, so the load fetches that read too and the loading overlay covers it.
 */
export function useReceivingEditSource(userId: string): FactoryEditSource {
  const queryClient = useQueryClient();
  return useMemo(() => {
    const source = formContextEditSource(queryClient, "receiving", (receiptCode) => ({
      fetch: (signal) => fetchReceivingFormContext(userId, [], receiptCode, signal),
      queryKey: receivingFormKeys.read(userId, [], receiptCode),
    }));
    return {
      ...source,
      async load(reference) {
        const record = await source.load(reference);
        if (record === null) return null;
        const selected = record.draft.selectedIds;
        await queryClient.fetchQuery({
          queryFn: ({ signal }) => fetchReceivingFormContext(userId, selected, null, signal),
          queryKey: receivingFormKeys.read(userId, selected, null),
          staleTime: EDIT_READ_STALE_TIME_MS,
        });
        return record;
      },
    };
  }, [queryClient, userId]);
}
