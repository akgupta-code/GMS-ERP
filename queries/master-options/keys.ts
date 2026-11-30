import type { MasterOptionSearchParams } from "@/types/master-option";

export const masterOptionKeys = {
  all: ["master-options"] as const,
  list: (userId: string) => [...masterOptionKeys.all, "list", userId] as const,
  /**
   * One option search's pages. It sits under the list, so every master write that refreshes the
   * option list refreshes the pickers too. The excluded ids are sorted and the absent filters
   * normalised, so the same search always hashes to the same key.
   */
  search: (userId: string, params: MasterOptionSearchParams) =>
    [
      ...masterOptionKeys.list(userId),
      "search",
      {
        exclude: [...(params.exclude ?? [])].sort(),
        kind: params.kind,
        quarry: params.quarry ?? null,
        search: params.search,
        type: params.type ?? null,
      },
    ] as const,
};
