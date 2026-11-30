import { fetchClient } from "@/lib/api-utils";
import type { Carrier, CarrierInput, CarrierTablePage, CarrierTableParams } from "@/types/carrier";

export function fetchCarriers(userId: string): Promise<Carrier[]> {
  return fetchClient("/api/carriers", {
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
  });
}

/** One page of the carriers master table for the committed search and sort. */
export function fetchCarrierTable(
  userId: string,
  query: CarrierTableParams,
  signal: AbortSignal
): Promise<CarrierTablePage> {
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
  return fetchClient(`/api/carriers/table?${params}`, {
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
    signal,
  });
}

export function createCarrier(userId: string, input: CarrierInput): Promise<string> {
  return fetchClient("/api/carriers", {
    body: JSON.stringify(input),
    headers: { "X-Expected-User-Id": userId },
    method: "POST",
  });
}

export function updateCarrier(
  userId: string,
  carrierId: string,
  input: CarrierInput
): Promise<string> {
  return fetchClient(`/api/carriers/${carrierId}`, {
    body: JSON.stringify(input),
    headers: { "X-Expected-User-Id": userId },
    method: "PATCH",
  });
}

export function deleteCarrier(
  userId: string,
  carrierId: string,
  expectedVersion: number
): Promise<void> {
  return fetchClient(`/api/carriers/${carrierId}?version=${expectedVersion}`, {
    headers: { "X-Expected-User-Id": userId },
    method: "DELETE",
  });
}
