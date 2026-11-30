import { fetchClient } from "@/lib/api-utils";
import type {
  Consumable,
  ConsumableInput,
  ConsumableTablePage,
  ConsumableTableParams,
} from "@/types/consumable";

export function fetchConsumables(userId: string): Promise<Consumable[]> {
  return fetchClient("/api/consumables", {
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
  });
}

/** One page of the consumable master table for the committed search and sort. */
export function fetchConsumableTable(
  userId: string,
  query: ConsumableTableParams,
  signal: AbortSignal
): Promise<ConsumableTablePage> {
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
  return fetchClient(`/api/consumables/table?${params}`, {
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
    signal,
  });
}

export function createConsumable(userId: string, input: ConsumableInput): Promise<string> {
  return fetchClient("/api/consumables", {
    body: JSON.stringify(input),
    headers: { "X-Expected-User-Id": userId },
    method: "POST",
  });
}

export function updateConsumable(
  userId: string,
  consumableId: string,
  input: ConsumableInput
): Promise<string> {
  return fetchClient(`/api/consumables/${consumableId}`, {
    body: JSON.stringify(input),
    headers: { "X-Expected-User-Id": userId },
    method: "PATCH",
  });
}

export function deleteConsumable(
  userId: string,
  consumableId: string,
  expectedVersion: number
): Promise<void> {
  return fetchClient(`/api/consumables/${consumableId}?version=${expectedVersion}`, {
    headers: { "X-Expected-User-Id": userId },
    method: "DELETE",
  });
}
