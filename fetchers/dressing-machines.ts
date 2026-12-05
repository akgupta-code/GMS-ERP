import { fetchClient } from "@/lib/api-utils";
import type {
  DressingMachineEditInput,
  DressingMachineInput,
  DressingMachineTablePage,
  DressingMachineTableParams,
} from "@/types/dressing-machine";
import type { MasterSavedRow } from "@/types/master-data";

/** One page of the dressing machine master table for the committed search and sort. */
export function fetchDressingMachineTable(
  userId: string,
  query: DressingMachineTableParams,
  signal: AbortSignal
): Promise<DressingMachineTablePage> {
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
  return fetchClient(`/api/dressing-machines/table?${params}`, {
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
    signal,
  });
}

export function createDressingMachine(
  userId: string,
  input: DressingMachineInput
): Promise<string> {
  return fetchClient("/api/dressing-machines", {
    body: JSON.stringify(input),
    headers: { "X-Expected-User-Id": userId },
    method: "POST",
  });
}

export function updateDressingMachine(
  userId: string,
  dressingMachineId: string,
  input: DressingMachineEditInput
): Promise<MasterSavedRow> {
  return fetchClient(`/api/dressing-machines/${dressingMachineId}`, {
    body: JSON.stringify(input),
    headers: { "X-Expected-User-Id": userId },
    method: "PATCH",
  });
}

export function deleteDressingMachine(
  userId: string,
  dressingMachineId: string,
  expectedVersion: number
): Promise<void> {
  return fetchClient(`/api/dressing-machines/${dressingMachineId}?version=${expectedVersion}`, {
    headers: { "X-Expected-User-Id": userId },
    method: "DELETE",
  });
}
