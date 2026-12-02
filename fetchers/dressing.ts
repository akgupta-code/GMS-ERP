import { fetchClient } from "@/lib/api-utils";
import type { DressingCreateInput, DressingUpdateInput } from "@/lib/validations/dressing-input";
import type {
  DressingCandidate,
  DressingCandidateDetail,
  DressingCreated,
  DressingDetail,
  DressingFilterOptions,
  DressingTablePage,
  DressingTableParams,
  DressingUpdated,
} from "@/types/dressing";
import type { FactoryFormContextInput } from "@/types/factory-form-context";
import type { PagedOptions } from "@/types/paged-options";

function appendFacets(params: URLSearchParams, facets: Record<string, string[]>) {
  for (const [key, values] of Object.entries(facets)) {
    for (const value of values) {
      params.append(key, value);
    }
  }
}

export function fetchDressingTable(
  userId: string,
  query: DressingTableParams,
  signal: AbortSignal
): Promise<DressingTablePage> {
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
  return fetchClient(`/api/dressing/table?${params}`, {
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
    signal,
  });
}

export function fetchDressingFilterOptions(
  userId: string,
  signal: AbortSignal
): Promise<DressingFilterOptions> {
  return fetchClient("/api/dressing/filter-options", {
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
    signal,
  });
}

/** One dressing entry's details sheet; the caller's `signal` cancels a stale read. */
export function fetchDressingDetail(
  userId: string,
  reference: string,
  signal: AbortSignal
): Promise<DressingDetail> {
  const params = new URLSearchParams({ reference });
  return fetchClient(`/api/dressing/detail?${params}`, {
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
    signal,
  });
}

/** The dressing form's candidates, source rows and next reference; the caller's `signal` cancels a stale read. */
export function fetchDressingFormContext(
  userId: string,
  reference: string | null,
  signal: AbortSignal
): Promise<FactoryFormContextInput> {
  const query = reference === null ? "" : `?${new URLSearchParams({ reference })}`;
  return fetchClient(`/api/dressing/form-context${query}`, {
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
    signal,
  });
}

/**
 * One page of the "Block / dressed piece" picker: received blocks first, then current dressed
 * pieces, filtered by `search` on the server. The route already returns the client's row shape.
 */
export function fetchDressingCandidates(
  userId: string,
  search: string,
  page: number,
  pageSize: number,
  signal: AbortSignal
): Promise<PagedOptions<DressingCandidate>> {
  const query = new URLSearchParams({
    page: String(page),
    pageSize: String(pageSize),
    search,
  });
  return fetchClient<PagedOptions<DressingCandidate>>(`/api/dressing/candidates?${query}`, {
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
    signal,
  });
}

/** One picked source's own rows, read when the picker resolves a value. */
export function fetchDressingCandidateDetail(
  userId: string,
  code: string,
  signal: AbortSignal
): Promise<DressingCandidateDetail> {
  const query = new URLSearchParams({ code });
  return fetchClient<DressingCandidateDetail>(`/api/dressing/candidate-detail?${query}`, {
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
    signal,
  });
}

export function createDressing(
  userId: string,
  input: DressingCreateInput
): Promise<DressingCreated> {
  return fetchClient("/api/dressing", {
    body: JSON.stringify(input),
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
    method: "POST",
  });
}

export function updateDressing(
  userId: string,
  dressingId: string,
  input: DressingUpdateInput
): Promise<DressingUpdated> {
  return fetchClient(`/api/dressing/${dressingId}`, {
    body: JSON.stringify(input),
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
    method: "PATCH",
  });
}

/** Deletes one dressing entry at the version the row showed; the server refuses a used output. */
export function deleteDressing(
  userId: string,
  dressingId: string,
  expectedVersion: number
): Promise<void> {
  return fetchClient(`/api/dressing/${dressingId}?version=${expectedVersion}`, {
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
    method: "DELETE",
  });
}
