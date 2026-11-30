import { fetchClient } from "@/lib/api-utils";
import type { SlabUpdateInput } from "@/lib/validations/sawing-input";
import type { FactoryFormContextInput } from "@/types/factory-form-context";
import type { SlabUpdated } from "@/types/sawing";
import type { SlabDetail, SlabFilterOptions, SlabTablePage, SlabTableParams } from "@/types/slabs";

/** The slab edit form's source job and piece; the caller's `signal` cancels a stale read. */
export function fetchSlabFormContext(
  userId: string,
  reference: string,
  signal: AbortSignal
): Promise<FactoryFormContextInput> {
  const params = new URLSearchParams({ reference });
  return fetchClient(`/api/slabs/form-context?${params}`, {
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
    signal,
  });
}

export function updateSlab(
  userId: string,
  slabId: string,
  input: SlabUpdateInput
): Promise<SlabUpdated> {
  return fetchClient(`/api/slabs/${slabId}`, {
    body: JSON.stringify(input),
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
    method: "PATCH",
  });
}

function appendList(params: URLSearchParams, key: string, values: readonly string[]) {
  for (const value of values) {
    params.append(key, value);
  }
}

export function fetchSlabTable(
  userId: string,
  query: SlabTableParams,
  signal: AbortSignal
): Promise<SlabTablePage> {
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
  for (const [key, values] of Object.entries(query.facets)) {
    appendList(params, key, values);
  }
  if (query.lengthMin) {
    params.set("lengthMin", query.lengthMin);
  }
  if (query.lengthMax) {
    params.set("lengthMax", query.lengthMax);
  }
  if (query.heightMin) {
    params.set("heightMin", query.heightMin);
  }
  if (query.heightMax) {
    params.set("heightMax", query.heightMax);
  }
  return fetchClient(`/api/slabs/table?${params}`, {
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
    signal,
  });
}

export function fetchSlabFilterOptions(
  userId: string,
  signal: AbortSignal
): Promise<SlabFilterOptions> {
  return fetchClient("/api/slabs/filter-options", {
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
    signal,
  });
}

/** One slab's details sheet; the caller's `signal` cancels a stale read. */
export function fetchSlabDetail(
  userId: string,
  reference: string,
  signal: AbortSignal
): Promise<SlabDetail> {
  const params = new URLSearchParams({ reference });
  return fetchClient(`/api/slabs/detail?${params}`, {
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
    signal,
  });
}
