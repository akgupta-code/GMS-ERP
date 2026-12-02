import { fetchClient } from "@/lib/api-utils";
import type {
  PurchaseBlockUpdateInput,
  PurchaseCreateInput,
} from "@/lib/validations/purchase-input";
import type {
  BlockPurchaseDetail,
  BlockPurchaseFilterOptions,
  BlockPurchaseTablePage,
  BlockPurchaseTableParams,
} from "@/types/block-purchases";
import type { FactoryFormContextInput } from "@/types/factory-form-context";
import type { PurchaseCreated, PurchaseUpdated } from "@/types/purchase";

export function createPurchase(
  userId: string,
  input: PurchaseCreateInput
): Promise<PurchaseCreated> {
  return fetchClient("/api/purchases", {
    body: JSON.stringify(input),
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
    method: "POST",
  });
}

export function updatePurchaseBlock(
  userId: string,
  purchaseId: string,
  input: PurchaseBlockUpdateInput
): Promise<PurchaseUpdated> {
  return fetchClient(`/api/purchases/${purchaseId}`, {
    body: JSON.stringify(input),
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
    method: "PATCH",
  });
}

/** Deletes one purchase at the version the row showed; the server refuses a received or dressed block. */
export function deletePurchase(
  userId: string,
  purchaseId: string,
  expectedVersion: number
): Promise<void> {
  return fetchClient(`/api/purchases/${purchaseId}?version=${expectedVersion}`, {
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
    method: "DELETE",
  });
}

function appendList(params: URLSearchParams, key: string, values: readonly string[]) {
  for (const value of values) {
    params.append(key, value);
  }
}

/** One page of the purchase table; the server packs whole purchase groups and reports its pages. */
export function fetchBlockPurchaseTable(
  userId: string,
  query: BlockPurchaseTableParams,
  signal: AbortSignal
): Promise<BlockPurchaseTablePage> {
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
  if (query.sort && query.dir) {
    params.set("sort", query.sort);
    params.set("dir", query.dir);
  }
  return fetchClient(`/api/purchases/table?${params}`, {
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
    signal,
  });
}

export function fetchBlockPurchaseFilterOptions(
  userId: string,
  signal: AbortSignal
): Promise<BlockPurchaseFilterOptions> {
  return fetchClient("/api/purchases/filter-options", {
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
    signal,
  });
}

/** One block purchase's details sheet; the caller's `signal` cancels a stale read. */
export function fetchBlockPurchaseDetail(
  userId: string,
  blockCode: string,
  signal: AbortSignal
): Promise<BlockPurchaseDetail> {
  return fetchClient(`/api/purchases/detail/${encodeURIComponent(blockCode)}`, {
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
    signal,
  });
}

/** The new-purchase form's next `PUR-n` and per-quarry block serials. */
export function fetchPurchaseFormContext(
  userId: string,
  signal: AbortSignal
): Promise<FactoryFormContextInput> {
  return fetchClient("/api/purchases/form-context", {
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
    signal,
  });
}

/** One block's purchase row, its receipt line and its derived status, for the edit form. */
export function fetchBlockFormContext(
  userId: string,
  blockCode: string,
  signal: AbortSignal
): Promise<FactoryFormContextInput> {
  return fetchClient(`/api/purchases/form-context/${encodeURIComponent(blockCode)}`, {
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
    signal,
  });
}
