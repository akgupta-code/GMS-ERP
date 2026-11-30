"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useMemo } from "react";
import { fetchLotFormContext } from "@/fetchers/lot-form-context";
import { ApiError } from "@/lib/api-utils";
import type { FactoryRecord } from "@/lib/factory/data";
import type { FactoryRecords } from "@/lib/factory/factory-operations";
import { formRecords } from "@/lib/factory/form-context";
import { lotsKeys } from "@/queries/lots/keys";
import type { FactoryEditRecord, FactoryEditSource } from "@/types/factory-edit-record";
import type { LotFormContextRead } from "@/types/lot-form-context";
import type { LotImages } from "@/types/lots";
import { formDraftResumeError } from "@/utils/form-drafts";

/** Null for a row that no longer exists, so the editor reports it instead of the read failing. */
function missingRow(error: unknown) {
  return error instanceof ApiError && error.status === 404;
}

/**
 * The read's lot rows plus their image bodies, which the form context leaves out (it carries the
 * count only). The lot form edits the images, so its draft must open with the stored ones.
 */
function withImages(records: FactoryRecords, images: readonly LotImages[]): FactoryRecords {
  return {
    ...records,
    lots: records.lots.map((record): FactoryRecord => {
      if (!record.operation) return record;
      return {
        ...record,
        operation: {
          ...record.operation,
          lotImages: images.find((entry) => entry.lotCode === record.id)?.images ?? [],
        },
      };
    }),
  };
}

/**
 * The lot editor's reads from `lot_form_context`: one `LOT-n` in, the lot's saved draft and write
 * target out. The read fills the form's own cache entry, so the form opens from it without a
 * second request, and every read is fresh so a save carries the version it expects.
 *
 * `resumeError` is the shared `formDraftResumeError` over the row this read returns, so every
 * message is the one the app already shows.
 */
export function useLotEditSource(
  userId: string,
  images: readonly LotImages[] | undefined
): FactoryEditSource {
  const queryClient = useQueryClient();
  return useMemo(() => {
    const readContext = async (reference: string): Promise<LotFormContextRead | null> => {
      try {
        return await queryClient.fetchQuery({
          queryFn: ({ signal }) => fetchLotFormContext(userId, reference, signal),
          queryKey: lotsKeys.formContext(userId, reference),
          staleTime: 0,
        });
      } catch (error) {
        if (missingRow(error)) return null;
        throw error;
      }
    };
    const readRecords = async (reference: string) => {
      const read = await readContext(reference);
      return read === null ? formRecords() : withImages(formRecords(read.records), images ?? []);
    };
    return {
      load: async (reference): Promise<FactoryEditRecord | null> => {
        const read = await readContext(reference);
        if (!read?.edit) return null;
        const record = withImages(formRecords(read.records), images ?? []).lots.find(
          (item) => item.id === reference
        );
        if (!record?.operation) return null;
        return {
          canEdit: read.edit.canEdit,
          draft: record.operation,
          reference: read.edit.reference,
          ...(read.edit.target === undefined ? {} : { target: read.edit.target }),
        };
      },
      resumeError: async (entry) =>
        formDraftResumeError(
          entry,
          entry.sourceId === undefined ? formRecords() : await readRecords(entry.sourceId)
        ),
    };
  }, [images, queryClient, userId]);
}
