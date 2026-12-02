import { fetchClient } from "@/lib/api-utils";
import type {
  LotCreateInput,
  LotSlabsAddInput,
  LotSlabsTransferInput,
  LotUpdateInput,
} from "@/lib/validations/lot-input";
import type {
  LotCreated,
  LotFilterOptions,
  LotImages,
  LotSlabsAdded,
  LotSlabsTransferred,
  LotTablePage,
  LotTableParams,
  LotUpdated,
} from "@/types/lots";

function appendFacets(params: URLSearchParams, facets: Record<string, string[]>) {
  for (const [key, values] of Object.entries(facets)) {
    for (const value of values) {
      params.append(key, value);
    }
  }
}

export function fetchLotTable(
  userId: string,
  query: LotTableParams,
  signal: AbortSignal
): Promise<LotTablePage> {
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
  for (const [key, value] of Object.entries(query.ranges)) {
    if (value !== null) {
      params.set(key, value);
    }
  }
  appendFacets(params, query.facets);
  return fetchClient(`/api/lots/table?${params}`, {
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
    signal,
  });
}

export function fetchLotFilterOptions(
  userId: string,
  signal: AbortSignal
): Promise<LotFilterOptions> {
  return fetchClient("/api/lots/filter-options", {
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
    signal,
  });
}

export function fetchLotImages(userId: string): Promise<LotImages[]> {
  return fetchClient("/api/lot-images", {
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
  });
}

export function createLot(userId: string, input: LotCreateInput): Promise<LotCreated> {
  return fetchClient("/api/lots", {
    body: JSON.stringify(input),
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
    method: "POST",
  });
}

export function updateLot(
  userId: string,
  lotId: string,
  input: LotUpdateInput
): Promise<LotUpdated> {
  return fetchClient(`/api/lots/${lotId}`, {
    body: JSON.stringify(input),
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
    method: "PATCH",
  });
}

export function deleteLot(userId: string, lotId: string, expectedVersion: number): Promise<void> {
  return fetchClient(`/api/lots/${lotId}?version=${expectedVersion}`, {
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
    method: "DELETE",
  });
}

export function addLotSlabs(
  userId: string,
  lotId: string,
  input: LotSlabsAddInput
): Promise<LotSlabsAdded> {
  return fetchClient(`/api/lots/${lotId}/slabs`, {
    body: JSON.stringify(input),
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
    method: "POST",
  });
}

/** `lotId` is the source lot; the destination travels in the input. */
export function transferLotSlabs(
  userId: string,
  lotId: string,
  input: LotSlabsTransferInput
): Promise<LotSlabsTransferred> {
  return fetchClient(`/api/lots/${lotId}/transfer`, {
    body: JSON.stringify(input),
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
    method: "POST",
  });
}
