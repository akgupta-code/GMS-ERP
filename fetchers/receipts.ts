import { fetchClient } from "@/lib/api-utils";
import type { ReceiptCreateInput, ReceiptUpdateInput } from "@/lib/validations/receipt-input";
import type { FactoryFormContextInput } from "@/types/factory-form-context";
import type {
  ReceiptCreated,
  ReceiptDetail,
  ReceiptFilterOptions,
  ReceiptTablePage,
  ReceiptTableParams,
  ReceiptUpdated,
} from "@/types/receipt";

export function createReceipt(userId: string, input: ReceiptCreateInput): Promise<ReceiptCreated> {
  return fetchClient("/api/receipts", {
    body: JSON.stringify(input),
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
    method: "POST",
  });
}

export function updateReceipt(
  userId: string,
  receiptId: string,
  input: ReceiptUpdateInput
): Promise<ReceiptUpdated> {
  return fetchClient(`/api/receipts/${receiptId}`, {
    body: JSON.stringify(input),
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
    method: "PATCH",
  });
}

/** Deletes one receipt at the version the row showed; the server refuses a dressed one. */
export function deleteReceipt(
  userId: string,
  receiptId: string,
  expectedVersion: number
): Promise<void> {
  return fetchClient(`/api/receipts/${receiptId}?version=${expectedVersion}`, {
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
    method: "DELETE",
  });
}

/** One page of the receipts table for the active search, facets, date range and page. */
export function fetchReceiptTable(
  userId: string,
  query: ReceiptTableParams,
  signal: AbortSignal
): Promise<ReceiptTablePage> {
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
    for (const value of values) {
      params.append(key, value);
    }
  }
  return fetchClient(`/api/receipts/table?${params}`, {
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
    signal,
  });
}

export function fetchReceiptFilterOptions(
  userId: string,
  signal: AbortSignal
): Promise<ReceiptFilterOptions> {
  return fetchClient("/api/receipts/filter-options", {
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
    signal,
  });
}

/** One receipt's details sheet; the caller's `signal` cancels a stale read. */
export function fetchReceiptDetail(
  userId: string,
  receiptCode: string,
  signal: AbortSignal
): Promise<ReceiptDetail> {
  return fetchClient(`/api/receipts/detail/${encodeURIComponent(receiptCode)}`, {
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
    signal,
  });
}

/**
 * The receiving form's context: every unreceived block, the receipt's own selected blocks and the
 * next `RCV-n`, plus — when the form edits a receipt — that receipt's own lines, so the editor
 * rebuilds its draft and addresses its uuid and version. The read is per selection set, which
 * stays fixed while the form is open.
 */
export function fetchReceivingFormContext(
  userId: string,
  selected: readonly string[],
  receiptCode: string | null,
  signal: AbortSignal
): Promise<FactoryFormContextInput> {
  const params = new URLSearchParams();
  for (const code of selected) {
    params.append("selected", code);
  }
  if (receiptCode !== null) {
    params.set("receipt", receiptCode);
  }
  const query = selected.length > 0 || receiptCode !== null ? `?${params.toString()}` : "";
  return fetchClient(`/api/receipts/form-context${query}`, {
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
    signal,
  });
}
