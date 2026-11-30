"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useMemo } from "react";
import { fetchDressingFormContext } from "@/fetchers/dressing";
import { ApiError } from "@/lib/api-utils";
import { createFactoryFormContext } from "@/lib/factory/form-context";
import { dressingKeys } from "@/queries/dressing/keys";
import type { FactoryEditRecord, FactoryEditSource } from "@/types/factory-edit-record";
import type { FactoryFormContextInput } from "@/types/factory-form-context";
import { formDraftResumeError } from "@/utils/form-drafts";

/** Null for a row that no longer exists, so the editor reports it instead of the read failing. */
function missingRow(error: unknown) {
  return error instanceof ApiError && error.status === 404;
}

/**
 * The dressing editor's reads from `get_dressing_form_context`: one reference in, the row's saved
 * draft and write target out. The read fills the form's own cache entry, so the form opens from it
 * without a second request, and every read is fresh so a save carries the version it expects.
 */
export function useDressingEditSource(userId: string): FactoryEditSource {
  const queryClient = useQueryClient();
  return useMemo(() => {
    const readContext = async (reference: string): Promise<FactoryFormContextInput | null> => {
      try {
        return await queryClient.fetchQuery({
          queryFn: ({ signal }) => fetchDressingFormContext(userId, reference, signal),
          queryKey: dressingKeys.formContext(userId, reference),
          staleTime: 0,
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
        const data = await readContext(reference);
        if (!data) return null;
        const context = createFactoryFormContext(data);
        const record = context.records.pieces.find((item) => item.id === reference);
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
