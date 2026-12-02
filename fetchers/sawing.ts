import { fetchClient } from "@/lib/api-utils";
import type { SawingCreateInput, SawingUpdateInput } from "@/lib/validations/sawing-input";
import type { FactoryFormContextInput } from "@/types/factory-form-context";
import type { PagedOptions } from "@/types/paged-options";
import type {
  SawingCreated,
  SawingDetail,
  SawingFilterOptions,
  SawingPieceCandidate,
  SawingPieceSource,
  SawingTablePage,
  SawingTableParams,
  SawingUpdated,
} from "@/types/sawing";

function appendFacets(params: URLSearchParams, facets: Record<string, string[]>) {
  for (const [key, values] of Object.entries(facets)) {
    for (const value of values) {
      params.append(key, value);
    }
  }
}

export function fetchSawingTable(
  userId: string,
  query: SawingTableParams,
  signal: AbortSignal
): Promise<SawingTablePage> {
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
  return fetchClient(`/api/sawing/table?${params}`, {
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
    signal,
  });
}

export function fetchSawingFilterOptions(
  userId: string,
  signal: AbortSignal
): Promise<SawingFilterOptions> {
  return fetchClient("/api/sawing/filter-options", {
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
    signal,
  });
}

/** One sawing job's details sheet; the caller's `signal` cancels a stale read. */
export function fetchSawingDetail(
  userId: string,
  reference: string,
  signal: AbortSignal
): Promise<SawingDetail> {
  const params = new URLSearchParams({ reference });
  return fetchClient(`/api/sawing/detail?${params}`, {
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
    signal,
  });
}

/** The sawing form's candidates, source rows and next reference; the caller's `signal` cancels a stale read. */
export function fetchSawingFormContext(
  userId: string,
  reference: string | null,
  signal: AbortSignal
): Promise<FactoryFormContextInput> {
  const query = reference === null ? "" : `?${new URLSearchParams({ reference })}`;
  return fetchClient(`/api/sawing/form-context${query}`, {
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
    signal,
  });
}

/**
 * One page of the sawing form's "Dressed piece code" picker, filtered by `search` on the server.
 * The route already returns the client's row shape.
 */
export function fetchSawingPieceCandidates(
  userId: string,
  search: string,
  page: number,
  pageSize: number,
  signal: AbortSignal
): Promise<PagedOptions<SawingPieceCandidate>> {
  const query = new URLSearchParams({
    page: String(page),
    pageSize: String(pageSize),
    search,
  });
  return fetchClient<PagedOptions<SawingPieceCandidate>>(`/api/sawing/piece-candidates?${query}`, {
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
    signal,
  });
}

/** One picked piece's own rows, read when the picker resolves a value. */
export function fetchSawingPieceSource(
  userId: string,
  code: string,
  signal: AbortSignal
): Promise<SawingPieceSource> {
  const query = new URLSearchParams({ code });
  return fetchClient<SawingPieceSource>(`/api/sawing/piece-source?${query}`, {
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
    signal,
  });
}

export function createSawing(userId: string, input: SawingCreateInput): Promise<SawingCreated> {
  return fetchClient("/api/sawing", {
    body: JSON.stringify(input),
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
    method: "POST",
  });
}

export function updateSawing(
  userId: string,
  sawingId: string,
  input: SawingUpdateInput
): Promise<SawingUpdated> {
  return fetchClient(`/api/sawing/${sawingId}`, {
    body: JSON.stringify(input),
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
    method: "PATCH",
  });
}

/** Deletes one sawing job at the version the row showed; the server refuses a job whose slabs are used. */
export function deleteSawing(
  userId: string,
  sawingId: string,
  expectedVersion: number
): Promise<void> {
  return fetchClient(`/api/sawing/${sawingId}?version=${expectedVersion}`, {
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
    method: "DELETE",
  });
}
