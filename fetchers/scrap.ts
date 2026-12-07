import { fetchClient } from "@/lib/api-utils";
import type { ScrapRecordInput } from "@/lib/validations/scrap-input";
import type {
  ScrapCostNotRecovered,
  ScrapCostNotRecoveredParams,
  ScrapFilterOptions,
  ScrapHistoryPage,
  ScrapHistoryParams,
  ScrapRecorded,
  ScrapStockPage,
  ScrapStockParams,
} from "@/types/scrap";

function appendFacets(params: URLSearchParams, facets: Record<string, string[]>) {
  for (const [key, values] of Object.entries(facets)) {
    for (const value of values) {
      params.append(key, value);
    }
  }
}

export function fetchScrapHistory(
  userId: string,
  query: ScrapHistoryParams,
  signal: AbortSignal
): Promise<ScrapHistoryPage> {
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
  if (query.sort && query.dir) {
    params.set("sort", query.sort);
    params.set("dir", query.dir);
  }
  appendFacets(params, query.facets);
  return fetchClient(`/api/scrap/history?${params}`, {
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
    signal,
  });
}

/** Administrators only: the lost cost of the donors the params name. The API refuses everyone else. */
export function fetchScrapCostNotRecovered(
  userId: string,
  query: ScrapCostNotRecoveredParams,
  signal: AbortSignal
): Promise<{ losses: ScrapCostNotRecovered[] }> {
  const params = new URLSearchParams();
  for (const scrapId of query.scrapIds) {
    params.append("scrapId", scrapId);
  }
  for (const processingNumber of query.processingNumbers) {
    params.append("processingNumber", String(processingNumber));
  }
  for (const slabCode of query.slabCodes) {
    params.append("slabCode", slabCode);
  }
  return fetchClient(`/api/scrap/cost-not-recovered?${params}`, {
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
    signal,
  });
}

export function fetchScrapStock(
  userId: string,
  query: ScrapStockParams,
  signal: AbortSignal
): Promise<ScrapStockPage> {
  const params = new URLSearchParams();
  if (query.sort && query.dir) {
    params.set("sort", query.sort);
    params.set("dir", query.dir);
  }
  appendFacets(params, query.facets);
  const suffix = params.size > 0 ? `?${params}` : "";
  return fetchClient(`/api/scrap/stock${suffix}`, {
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
    signal,
  });
}

export function fetchScrapFilterOptions(
  userId: string,
  signal: AbortSignal
): Promise<ScrapFilterOptions> {
  return fetchClient("/api/scrap/filter-options", {
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
    signal,
  });
}

export function recordScrap(userId: string, input: ScrapRecordInput): Promise<ScrapRecorded> {
  return fetchClient("/api/scrap", {
    body: JSON.stringify(input),
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
    method: "POST",
  });
}

/** Deletes the newest scrap entry; `expectedNumber` is the scrap number the row shows. */
export function deleteScrap(
  userId: string,
  scrapId: string,
  expectedNumber: number
): Promise<void> {
  return fetchClient(`/api/scrap/${scrapId}?number=${expectedNumber}`, {
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
    method: "DELETE",
  });
}
