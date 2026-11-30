import { fetchClient } from "@/lib/api-utils";
import type {
  ProcessingLine,
  ProcessingLineInput,
  ProcessingLineTablePage,
  ProcessingLineTableParams,
} from "@/types/processing-line";

export function fetchProcessingLines(userId: string): Promise<ProcessingLine[]> {
  return fetchClient("/api/processing-lines", {
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
  });
}

/** One page of the processing line master table for the committed search and sort. */
export function fetchProcessingLineTable(
  userId: string,
  query: ProcessingLineTableParams,
  signal: AbortSignal
): Promise<ProcessingLineTablePage> {
  const params = new URLSearchParams({
    page: String(query.page),
    pageSize: String(query.pageSize),
  });
  if (query.q) {
    params.set("q", query.q);
  }
  if (query.sort && query.dir) {
    params.set("sort", query.sort);
    params.set("dir", query.dir);
  }
  return fetchClient(`/api/processing-lines/table?${params}`, {
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
    signal,
  });
}

export function createProcessingLine(userId: string, input: ProcessingLineInput): Promise<string> {
  return fetchClient("/api/processing-lines", {
    body: JSON.stringify(input),
    headers: { "X-Expected-User-Id": userId },
    method: "POST",
  });
}

export function updateProcessingLine(
  userId: string,
  processingLineId: string,
  input: ProcessingLineInput
): Promise<string> {
  return fetchClient(`/api/processing-lines/${processingLineId}`, {
    body: JSON.stringify(input),
    headers: { "X-Expected-User-Id": userId },
    method: "PATCH",
  });
}

export function deleteProcessingLine(
  userId: string,
  processingLineId: string,
  expectedVersion: number
): Promise<void> {
  return fetchClient(`/api/processing-lines/${processingLineId}?version=${expectedVersion}`, {
    headers: { "X-Expected-User-Id": userId },
    method: "DELETE",
  });
}
