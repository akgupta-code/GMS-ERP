import type { SlabTableParams } from "@/types/slabs";

/**
 * The register reads slabs directly (`query_slabs`), so it has its own root instead of nesting
 * under the sawing list. Each read's subtree lets the invalidation map refresh exactly what a
 * write can change; only the paged table sits under the list.
 */
export const slabKeys = {
  all: ["slabs"] as const,
  detail: (userId: string, reference: string) => [...slabKeys.details(userId), reference] as const,
  /** Every open slab sheet. */
  details: (userId: string) => [...slabKeys.all, "detail", userId] as const,
  filterOptions: (userId: string) => [...slabKeys.all, "filter-options", userId] as const,
  formContext: (userId: string, reference: string) =>
    [...slabKeys.formContexts(userId), reference] as const,
  /** Every open edit form's source job and piece. */
  formContexts: (userId: string) => [...slabKeys.all, "form-context", userId] as const,
  list: (userId: string) => [...slabKeys.all, "list", userId] as const,
  table: (userId: string, params: SlabTableParams) =>
    [...slabKeys.list(userId), "table", params] as const,
};
