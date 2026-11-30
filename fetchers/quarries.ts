import { fetchClient } from "@/lib/api-utils";
import type { Quarry, QuarryInput, QuarryTablePage, QuarryTableParams } from "@/types/quarry";

export function fetchQuarries(userId: string): Promise<Quarry[]> {
  return fetchClient("/api/quarries", {
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
  });
}

/** One page of the quarry master table for the committed search and sort. */
export function fetchQuarryTable(
  userId: string,
  query: QuarryTableParams,
  signal: AbortSignal
): Promise<QuarryTablePage> {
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
  return fetchClient(`/api/quarries/table?${params}`, {
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
    signal,
  });
}

export function createQuarry(userId: string, input: QuarryInput): Promise<string> {
  return fetchClient("/api/quarries", {
    body: JSON.stringify(input),
    headers: { "X-Expected-User-Id": userId },
    method: "POST",
  });
}

export function updateQuarry(
  userId: string,
  quarryId: string,
  input: QuarryInput
): Promise<string> {
  return fetchClient(`/api/quarries/${quarryId}`, {
    body: JSON.stringify(input),
    headers: { "X-Expected-User-Id": userId },
    method: "PATCH",
  });
}

export function deleteQuarry(
  userId: string,
  quarryId: string,
  expectedVersion: number
): Promise<void> {
  return fetchClient(`/api/quarries/${quarryId}?version=${expectedVersion}`, {
    headers: { "X-Expected-User-Id": userId },
    method: "DELETE",
  });
}
