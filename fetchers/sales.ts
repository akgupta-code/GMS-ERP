import { fetchClient } from "@/lib/api-utils";
import type { SaleFilterOptions, SaleTablePage, SaleTableParams } from "@/types/sales";

function appendList(params: URLSearchParams, key: string, values: readonly string[]) {
  for (const value of values) {
    params.append(key, value);
  }
}

export function fetchSaleTable(
  userId: string,
  query: SaleTableParams,
  signal: AbortSignal
): Promise<SaleTablePage> {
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
  if (query.sort !== null && query.dir !== null) {
    params.set("sort", query.sort);
    params.set("dir", query.dir);
  }
  for (const [key, values] of Object.entries(query.facets)) {
    appendList(params, key, values);
  }
  return fetchClient(`/api/sales/table?${params}`, {
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
    signal,
  });
}

export function fetchSaleFilterOptions(
  userId: string,
  signal: AbortSignal
): Promise<SaleFilterOptions> {
  return fetchClient("/api/sales/filter-options", {
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
    signal,
  });
}
