import { fetchClient } from "@/lib/api-utils";
import type { FactoryRecord } from "@/lib/factory/data";
import { mapFormProcessingEntry, mapFormSlabRows } from "@/lib/mappers/form-records";
import type { FactoryEditRow } from "@/types/factory-edit-record";
import type { FormProcessingEntryRow, FormSlabRow } from "@/types/form-slab-row";
import type { PagedOptions } from "@/types/paged-options";
import type { ProcessingCandidate } from "@/types/processing";

/** What the processing form reads instead of the provider's record set. */
export interface ProcessingFormData {
  defaultStage: string;
  /**
   * The edited entry's server row and expected version, so the editor writes the row it read;
   * absent for a new entry. `load` in the edit source passes it to the save.
   */
  edit?: FactoryEditRow;
  /** The edited entry's saved record; null for a new entry. */
  entry: FactoryRecord | null;
  nextReference: string;
  slabs: FactoryRecord[];
}

interface ProcessingFormResponse {
  defaultStage: string;
  entry: FormProcessingEntryRow | null;
  nextReference: string;
  slabs: FormSlabRow[];
}

/** A processing entry is editable by both roles as soon as the read returned it. */
function editRow(entry: FormProcessingEntryRow): FactoryEditRow {
  return {
    canEdit: true,
    reference: `PRC-${entry.processingNumber}`,
    target: { expectedVersion: entry.version, recordId: entry.processingId },
  };
}

/**
 * The processing form's own read: the next reference, the stage a new entry continues and — when
 * editing — the entry's own pieces' slabs. `processingCode` is the `PRC-n` being edited.
 */
export function fetchProcessingForm(
  userId: string,
  processingCode: string | undefined,
  signal?: AbortSignal
): Promise<ProcessingFormData> {
  const query =
    processingCode === undefined ? "" : `?processing=${encodeURIComponent(processingCode)}`;
  return fetchClient<ProcessingFormResponse>(`/api/processing/form${query}`, {
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
    ...(signal === undefined ? {} : { signal }),
  }).then((data) => ({
    defaultStage: data.defaultStage,
    edit: data.entry === null ? undefined : editRow(data.entry),
    entry: data.entry === null ? null : mapFormProcessingEntry(data.entry),
    nextReference: data.nextReference,
    slabs: mapFormSlabRows(data.slabs),
  }));
}

/**
 * One page of the processing piece picker: the pieces waiting for `stage`, ordered as the form's
 * option list, filtered by `search` on the server. The route already returns the client's row
 * shape (`pieceCode`, `blockCode`, `eligibleSlabs`, `sawingNumber`), so this passes it through.
 */
export function fetchProcessingCandidates(
  userId: string,
  stage: string,
  search: string,
  page: number,
  pageSize: number,
  signal: AbortSignal
): Promise<PagedOptions<ProcessingCandidate>> {
  const query = new URLSearchParams({
    page: String(page),
    pageSize: String(pageSize),
    search,
    stage,
  });
  return fetchClient<PagedOptions<ProcessingCandidate>>(`/api/processing/candidates?${query}`, {
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
    signal,
  });
}
