"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useMemo } from "react";
import { fetchSlabFormContext } from "@/fetchers/slabs";
import { ApiError } from "@/lib/api-utils";
import { createFactoryFormContext } from "@/lib/factory/form-context";
import { EDIT_READ_STALE_TIME_MS } from "@/queries/edit-read";
import { slabKeys } from "@/queries/slabs/keys";
import type { FactoryEditRecord, FactoryEditSource } from "@/types/factory-edit-record";
import type { FactoryFormContextInput } from "@/types/factory-form-context";
import { formDraftResumeError } from "@/utils/form-drafts";

/** Null for a row that no longer exists, so the editor reports it instead of the read failing. */
function missingRow(error: unknown) {
  return error instanceof ApiError && error.status === 404;
}

/**
 * The slab editor's reads from `get_slab_form_context`: one reference in, the slab's saved draft
 * and write target out. The read fills the form's own cache entry, so the form opens from it
 * without a second request. `load` reuses a read inside the edit window, which the row menu may have
 * started; the save's version check stays with the server.
 */
export function useSlabEditSource(userId: string): FactoryEditSource {
  const queryClient = useQueryClient();
  return useMemo(() => {
    const readContext = async (
      reference: string,
      staleTime = 0
    ): Promise<FactoryFormContextInput | null> => {
      try {
        return await queryClient.fetchQuery({
          queryFn: ({ signal }) => fetchSlabFormContext(userId, reference, signal),
          queryKey: slabKeys.formContext(userId, reference),
          staleTime,
        });
      } catch (error) {
        if (missingRow(error)) return null;
        throw error;
      }
    };
    const readRecords = async (reference: string) =>
      createFactoryFormContext((await readContext(reference)) ?? {}).records;
    return {
      load: async (reference): Promise<FactoryEditRecord | null> => {
        const data = await readContext(reference, EDIT_READ_STALE_TIME_MS);
        if (!data) return null;
        const context = createFactoryFormContext(data);
        const record = context.records.slabs.find((item) => item.id === reference);
        if (!(record?.operation && context.edit)) return null;
        return {
          canEdit: context.edit.canEdit,
          draft: record.operation,
          reference: context.edit.reference,
          target: context.edit.target,
        };
      },
      resumeError: async (entry) =>
        formDraftResumeError(
          entry,
          entry.sourceId === undefined
            ? createFactoryFormContext().records
            : await readRecords(entry.sourceId)
        ),
    };
  }, [queryClient, userId]);
}
