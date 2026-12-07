"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useMemo } from "react";
import { fetchLotFormContext } from "@/fetchers/lot-form-context";
import { fetchLotImages } from "@/fetchers/lots";
import { ApiError } from "@/lib/api-utils";
import type { FactoryRecord } from "@/lib/factory/data";
import type { FactoryRecords } from "@/lib/factory/factory-operations";
import { formRecords } from "@/lib/factory/form-context";
import { EDIT_READ_STALE_TIME_MS } from "@/queries/edit-read";
import { lotsKeys } from "@/queries/lots/keys";
import type { FactoryEditRecord, FactoryEditSource } from "@/types/factory-edit-record";
import type { LotFormContextRead } from "@/types/lot-form-context";
import type { LotImage } from "@/types/lot-image";
import { formDraftResumeError } from "@/utils/form-drafts";

/** Null for a row that no longer exists, so the editor reports it instead of the read failing. */
function missingRow(error: unknown) {
  return error instanceof ApiError && error.status === 404;
}

/**
 * Attaches one lot's stored images to its record. The form context carries only the count, and the
 * lot form edits the images, so its draft opens with them.
 */
function withImages(records: FactoryRecords, lotCode: string, images: LotImage[]): FactoryRecords {
  return {
    ...records,
    lots: records.lots.map((record): FactoryRecord => {
      if (!record.operation || record.id !== lotCode) return record;
      return { ...record, operation: { ...record.operation, lotImages: images } };
    }),
  };
}

/**
 * The lot editor's reads: one `LOT-n` in, the lot's saved draft, its images and its write target
 * out. The form context and the images are read inside the edit window, which the row menu may have
 * started, so a save carries the version the server returned and signed image URLs stay unexpired.
 * `resumeError` reads them fresh.
 *
 * `resumeError` is the shared `formDraftResumeError` over the row this read returns, so every
 * message is the one the app already shows.
 */
export function useLotEditSource(userId: string): FactoryEditSource {
  const queryClient = useQueryClient();
  return useMemo(() => {
    const readContext = async (
      reference: string,
      staleTime = 0
    ): Promise<LotFormContextRead | null> => {
      try {
        return await queryClient.fetchQuery({
          queryFn: ({ signal }) => fetchLotFormContext(userId, reference, signal),
          queryKey: lotsKeys.formContext(userId, reference),
          staleTime,
        });
      } catch (error) {
        if (missingRow(error)) return null;
        throw error;
      }
    };
    const readImages = (reference: string, staleTime = 0) =>
      queryClient.fetchQuery({
        queryFn: ({ signal }) => fetchLotImages(userId, reference, signal),
        queryKey: lotsKeys.lotImages(userId, reference),
        staleTime,
      });
    const readRecords = async (reference: string) => {
      const read = await readContext(reference);
      if (read === null) return formRecords();
      return withImages(formRecords(read.records), reference, await readImages(reference));
    };
    return {
      load: async (reference): Promise<FactoryEditRecord | null> => {
        const read = await readContext(reference, EDIT_READ_STALE_TIME_MS);
        if (!read?.edit) return null;
        const images = await readImages(reference, EDIT_READ_STALE_TIME_MS);
        const record = withImages(formRecords(read.records), reference, images).lots.find(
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
  }, [queryClient, userId]);
}
