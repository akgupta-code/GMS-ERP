import { RECORD_DIMENSION_FILTERS } from "@/constants/record-filters";
import { INITIAL_TABLE_FILTERS } from "@/constants/record-table";
import type { AppliedRecordFilter, RecordFacetDefinition } from "@/types/record-filters";
import type { TableFilters } from "@/types/record-table";
import { formatDisplayDate } from "@/utils/format-date";
import { getRecordFacetQueries } from "@/utils/record-filters";

interface AppliedRecordFilterOptions {
  dateLabel?: string;
  dimensions?: boolean;
  statusItems?: { label: string; value: string }[];
}

function rangeLabel(min: string | undefined, max: string | undefined) {
  if (min && max) return `${min} – ${max}`;
  return min ? `≥ ${min}` : `≤ ${max}`;
}

export function dateRangeLabel({ from, to }: Pick<TableFilters, "from" | "to">) {
  if (from && to) return `${formatDisplayDate(from)} – ${formatDisplayDate(to)}`;
  return from ? `From ${formatDisplayDate(from)}` : `To ${formatDisplayDate(to)}`;
}

export function getAppliedRecordFilters(
  filters: TableFilters,
  definitions: RecordFacetDefinition[],
  { dateLabel, dimensions, statusItems }: AppliedRecordFilterOptions = {}
): AppliedRecordFilter[] {
  const applied: AppliedRecordFilter[] = [];
  if (filters.search.trim())
    applied.push({
      id: "search",
      keys: ["search"],
      kind: "fields",
      label: `Search: ${filters.search.trim()}`,
    });
  if (dateLabel && (filters.from || filters.to)) {
    applied.push({
      id: "date",
      keys: ["from", "to"],
      kind: "fields",
      label: `${dateLabel}: ${dateRangeLabel(filters)}`,
    });
  }
  if (statusItems && filters.status !== INITIAL_TABLE_FILTERS.status) {
    const status =
      statusItems.find((item) => item.value === filters.status)?.label ?? filters.status;
    applied.push({ id: "status", keys: ["status"], kind: "fields", label: `Status: ${status}` });
  }
  for (const definition of definitions) {
    const labels = new Map(definition.items.map((item) => [item.value, item.label]));
    for (const value of new Set(getRecordFacetQueries(filters, definition.key))) {
      applied.push({
        id: JSON.stringify([definition.key, value]),
        key: definition.key,
        kind: "facet",
        label: `${definition.label}: ${labels.get(value) ?? value}`,
        value,
      });
    }
  }
  if (dimensions) {
    for (const dimension of RECORD_DIMENSION_FILTERS) {
      const min = filters[dimension.min];
      const max = filters[dimension.max];
      if (min || max)
        applied.push({
          id: dimension.min,
          keys: [dimension.min, dimension.max],
          kind: "fields",
          label: `${dimension.label}: ${rangeLabel(min, max)}`,
        });
    }
  }
  return applied;
}

export function removeAppliedRecordFilter(
  filters: TableFilters,
  applied: AppliedRecordFilter
): TableFilters {
  if (applied.kind === "facet") {
    const remaining = getRecordFacetQueries(filters, applied.key).filter(
      (value) => value !== applied.value
    );
    return { ...filters, facets: { ...filters.facets, [applied.key]: remaining }, page: 1 };
  }
  const next = { ...filters, page: 1 };
  for (const key of applied.keys) next[key] = key === "status" ? INITIAL_TABLE_FILTERS.status : "";
  return next;
}
