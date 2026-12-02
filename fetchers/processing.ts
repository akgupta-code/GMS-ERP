import { fetchClient } from "@/lib/api-utils";
import type {
  ProcessingCreateInput,
  ProcessingUpdateInput,
} from "@/lib/validations/processing-input";
import type {
  ProcessingCreated,
  ProcessingFilterOptions,
  ProcessingTablePage,
  ProcessingTableParams,
  ProcessingUpdated,
} from "@/types/processing";

function appendFacets(params: URLSearchParams, facets: Record<string, string[]>) {
  for (const [key, values] of Object.entries(facets)) {
    for (const value of values) {
      params.append(key, value);
    }
  }
}

export function fetchProcessingTable(
  userId: string,
  query: ProcessingTableParams,
  signal: AbortSignal
): Promise<ProcessingTablePage> {
  const params = new URLSearchParams({
    page: String(query.page),
    pageSize: String(query.pageSize),
  });
  if (query.q) {
    params.set("q", query.q);
  }
  if (query.from) {
    params.set("from", query.from);
  }
  if (query.to) {
    params.set("to", query.to);
  }
  appendFacets(params, query.facets);
  return fetchClient(`/api/processing/table?${params}`, {
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
    signal,
  });
}

export function fetchProcessingFilterOptions(
  userId: string,
  signal: AbortSignal
): Promise<ProcessingFilterOptions> {
  return fetchClient("/api/processing/filter-options", {
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
    signal,
  });
}

export function createProcessing(
  userId: string,
  input: ProcessingCreateInput
): Promise<ProcessingCreated> {
  return fetchClient("/api/processing", {
    body: JSON.stringify(input),
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
    method: "POST",
  });
}

export function updateProcessing(
  userId: string,
  processingId: string,
  input: ProcessingUpdateInput
): Promise<ProcessingUpdated> {
  return fetchClient(`/api/processing/${processingId}`, {
    body: JSON.stringify(input),
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
    method: "PATCH",
  });
}

export function deleteProcessing(
  userId: string,
  processingId: string,
  expectedVersion: number
): Promise<void> {
  return fetchClient(`/api/processing/${processingId}?version=${expectedVersion}`, {
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
    method: "DELETE",
  });
}
