import { fetchClient } from "@/lib/api-utils";
import type {
  TransportRate,
  TransportRateInput,
  TransportRateTablePage,
  TransportRateTableParams,
} from "@/types/transport-rate";

export function fetchTransportRates(userId: string): Promise<TransportRate[]> {
  return fetchClient("/api/transport-rates", {
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
  });
}

/** One page of the transport rate master table for the committed search and sort. */
export function fetchTransportRateTable(
  userId: string,
  query: TransportRateTableParams,
  signal: AbortSignal
): Promise<TransportRateTablePage> {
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
  return fetchClient(`/api/transport-rates/table?${params}`, {
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
    signal,
  });
}

export function createTransportRate(userId: string, input: TransportRateInput): Promise<string> {
  return fetchClient("/api/transport-rates", {
    body: JSON.stringify(input),
    headers: { "X-Expected-User-Id": userId },
    method: "POST",
  });
}

export function updateTransportRate(
  userId: string,
  transportRateId: string,
  input: TransportRateInput
): Promise<string> {
  return fetchClient(`/api/transport-rates/${transportRateId}`, {
    body: JSON.stringify(input),
    headers: { "X-Expected-User-Id": userId },
    method: "PATCH",
  });
}

export function deleteTransportRate(
  userId: string,
  transportRateId: string,
  expectedVersion: number
): Promise<void> {
  return fetchClient(`/api/transport-rates/${transportRateId}?version=${expectedVersion}`, {
    headers: { "X-Expected-User-Id": userId },
    method: "DELETE",
  });
}
