import { fetchClient } from "@/lib/api-utils";
import type {
  Contractor,
  ContractorInput,
  ContractorLedgers,
  ContractorPaymentInput,
} from "@/types/contractor";

export function fetchContractors(userId: string): Promise<Contractor[]> {
  return fetchClient("/api/contractors", {
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
  });
}

/** Every contractor's ledger comes from one read; the caller's `signal` cancels a stale request. */
export function fetchContractorLedgers(
  userId: string,
  signal: AbortSignal
): Promise<ContractorLedgers> {
  return fetchClient("/api/contractors/ledger", {
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
    signal,
  });
}

export function createContractor(userId: string, input: ContractorInput): Promise<string> {
  return fetchClient("/api/contractors", {
    body: JSON.stringify(input),
    headers: { "X-Expected-User-Id": userId },
    method: "POST",
  });
}

export function updateContractor(
  userId: string,
  contractorId: string,
  input: ContractorInput
): Promise<string> {
  return fetchClient(`/api/contractors/${contractorId}`, {
    body: JSON.stringify(input),
    headers: { "X-Expected-User-Id": userId },
    method: "PATCH",
  });
}

export function createContractorPayment(
  userId: string,
  contractorId: string,
  input: ContractorPaymentInput
): Promise<string> {
  return fetchClient(`/api/contractors/${contractorId}/payments`, {
    body: JSON.stringify(input),
    headers: { "X-Expected-User-Id": userId },
    method: "POST",
  });
}

export function updateContractorPayment(
  userId: string,
  contractorId: string,
  paymentId: string,
  input: ContractorPaymentInput
): Promise<string> {
  return fetchClient(`/api/contractors/${contractorId}/payments/${paymentId}`, {
    body: JSON.stringify(input),
    headers: { "X-Expected-User-Id": userId },
    method: "PATCH",
  });
}

export function deleteContractorPayment(
  userId: string,
  contractorId: string,
  paymentId: string,
  expectedVersion: number
): Promise<void> {
  return fetchClient(
    `/api/contractors/${contractorId}/payments/${paymentId}?version=${expectedVersion}`,
    {
      headers: { "X-Expected-User-Id": userId },
      method: "DELETE",
    }
  );
}
