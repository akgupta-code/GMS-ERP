import { fetchClient } from "@/lib/api-utils";
import type { MasterOptionPage, MasterOptionSearchParams } from "@/types/master-option";
import type { MemberMasterOptions } from "@/types/master-options";

export function fetchMasterOptions(userId: string): Promise<MemberMasterOptions> {
  return fetchClient("/api/master-options", {
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
  });
}

/** One option page holds this many rows, as the other pickers do. */
export const MASTER_OPTION_PAGE_SIZE = 20;

/** One searched page of a master list, for the factory forms' dropdowns. */
export function fetchMasterOptionPage(
  userId: string,
  params: MasterOptionSearchParams,
  page: number,
  signal: AbortSignal
): Promise<MasterOptionPage> {
  const query = new URLSearchParams({
    page: String(page),
    pageSize: String(MASTER_OPTION_PAGE_SIZE),
  });
  if (params.search) {
    query.set("q", params.search);
  }
  if (params.type) {
    query.set("type", params.type);
  }
  if (params.quarry) {
    query.set("quarry", params.quarry);
  }
  for (const id of params.exclude ?? []) {
    query.append("exclude", id);
  }
  return fetchClient(`/api/master-options/${params.kind}?${query}`, {
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
    signal,
  });
}
