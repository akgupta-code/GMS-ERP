"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useMemo } from "react";
import { fetchProcessingForm, type ProcessingFormData } from "@/fetchers/processing-form";
import { ApiError } from "@/lib/api-utils";
import { formRecords } from "@/lib/factory/form-context";
import { EDIT_READ_STALE_TIME_MS } from "@/queries/edit-read";
import { processingKeys } from "@/queries/processing/keys";
import type { FactoryEditRecord, FactoryEditSource } from "@/types/factory-edit-record";
import { formDraftResumeError } from "@/utils/form-drafts";

/** Null for a row that no longer exists, so the editor reports it instead of the read failing. */
function missingRow(error: unknown) {
  return error instanceof ApiError && error.status === 404;
}

/**
 * The processing editor's reads from `get_processing_form`: one `PRC-n` in, the entry's saved draft
 * and write target out. The read fills the form's own cache entry, so the form opens from it
 * without a second request. `load` reuses a read inside the edit window, which the row menu may have
 * started; the save's version check stays with the server.
 *
 * `resumeError` is the shared `formDraftResumeError` over the row this read returns, so every
 * message is the one the app already shows.
 */
export function useProcessingEditSource(userId: string): FactoryEditSource {
  const queryClient = useQueryClient();
  return useMemo(() => {
    const readForm = async (
      reference: string,
      staleTime = 0
    ): Promise<ProcessingFormData | null> => {
      try {
        return await queryClient.fetchQuery({
          queryFn: ({ signal }) => fetchProcessingForm(userId, reference, signal),
          queryKey: processingKeys.form(userId, reference),
          staleTime,
        });
      } catch (error) {
        if (missingRow(error)) return null;
        throw error;
      }
    };
    const readRecords = async (reference: string) => {
      const data = await readForm(reference);
      return formRecords({
        processing: data?.entry ? [data.entry] : [],
        slabs: data?.slabs ?? [],
      });
    };
    return {
      load: async (reference): Promise<FactoryEditRecord | null> => {
        const data = await readForm(reference, EDIT_READ_STALE_TIME_MS);
        const draft = data?.entry?.operation;
        if (!(data?.edit && draft)) return null;
        return {
          canEdit: data.edit.canEdit,
          draft,
          reference: data.edit.reference,
          ...(data.edit.target === undefined ? {} : { target: data.edit.target }),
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
