import { fetchClient } from "@/lib/api-utils";
import type {
  Customer,
  CustomerInput,
  CustomerTablePage,
  CustomerTableParams,
} from "@/types/customer";

export function fetchCustomers(userId: string): Promise<Customer[]> {
  return fetchClient("/api/customers", {
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
  });
}

/** One page of the customer master table for the committed search and sort. */
export function fetchCustomerTable(
  userId: string,
  query: CustomerTableParams,
  signal: AbortSignal
): Promise<CustomerTablePage> {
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
  return fetchClient(`/api/customers/table?${params}`, {
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
    signal,
  });
}

export function createCustomer(userId: string, input: CustomerInput): Promise<string> {
  return fetchClient("/api/customers", {
    body: JSON.stringify(input),
    headers: { "X-Expected-User-Id": userId },
    method: "POST",
  });
}

export function updateCustomer(
  userId: string,
  customerId: string,
  input: CustomerInput
): Promise<string> {
  return fetchClient(`/api/customers/${customerId}`, {
    body: JSON.stringify(input),
    headers: { "X-Expected-User-Id": userId },
    method: "PATCH",
  });
}

export function deleteCustomer(
  userId: string,
  customerId: string,
  expectedVersion: number
): Promise<void> {
  return fetchClient(`/api/customers/${customerId}?version=${expectedVersion}`, {
    headers: { "X-Expected-User-Id": userId },
    method: "DELETE",
  });
}
