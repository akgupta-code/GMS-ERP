import { fetchClient } from "@/lib/api-utils";
import type {
  SawingMachine,
  SawingMachineInput,
  SawingMachineTablePage,
  SawingMachineTableParams,
} from "@/types/sawing-machine";

export function fetchSawingMachines(userId: string): Promise<SawingMachine[]> {
  return fetchClient("/api/sawing-machines", {
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
  });
}

/** One page of the sawing machine master table for the committed search and sort. */
export function fetchSawingMachineTable(
  userId: string,
  query: SawingMachineTableParams,
  signal: AbortSignal
): Promise<SawingMachineTablePage> {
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
  return fetchClient(`/api/sawing-machines/table?${params}`, {
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
    signal,
  });
}

export function createSawingMachine(userId: string, input: SawingMachineInput): Promise<string> {
  return fetchClient("/api/sawing-machines", {
    body: JSON.stringify(input),
    headers: { "X-Expected-User-Id": userId },
    method: "POST",
  });
}

export function updateSawingMachine(
  userId: string,
  sawingMachineId: string,
  input: SawingMachineInput
): Promise<string> {
  return fetchClient(`/api/sawing-machines/${sawingMachineId}`, {
    body: JSON.stringify(input),
    headers: { "X-Expected-User-Id": userId },
    method: "PATCH",
  });
}

export function deleteSawingMachine(
  userId: string,
  sawingMachineId: string,
  expectedVersion: number
): Promise<void> {
  return fetchClient(`/api/sawing-machines/${sawingMachineId}?version=${expectedVersion}`, {
    headers: { "X-Expected-User-Id": userId },
    method: "DELETE",
  });
}
