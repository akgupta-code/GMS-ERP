import {
  RECORD_ADMIN_FACETS,
  RECORD_CODE_FACETS,
  RECORD_FACET_LABELS,
  RECORD_FACET_VALUE_LABELS,
  RECORD_ORDERED_FACETS,
  RECORD_SECTION_FACETS,
} from "@/constants/record-filters";
import type {
  OperationalFilterSection,
  OperationalFilters,
  RecordFacetDefinition,
  RecordFacetKey,
} from "@/types/record-filters";

export function getRecordFacetKeys(section: OperationalFilterSection, isAdmin: boolean) {
  return RECORD_SECTION_FACETS[section].filter(
    (key) => isAdmin || !RECORD_ADMIN_FACETS.includes(key)
  );
}

function getRecordFacetLabel(section: OperationalFilterSection, key: RecordFacetKey) {
  if (key === "stage" && section === "slabs") return "Processing stage";
  if (key === "stage" && section === "scrap-history") return "Stage at scrapping";
  if (key === "machine" && section === "processing") return "Processing line";
  return RECORD_FACET_LABELS[key];
}

/** The same definitions from a server-delivered option list instead of facts over every row. */
export function getRecordFacetDefinitionsFromValues(
  section: OperationalFilterSection,
  values: Partial<Record<RecordFacetKey, readonly string[]>>,
  isAdmin: boolean,
  filters: OperationalFilters
): RecordFacetDefinition[] {
  return getRecordFacetKeys(section, isAdmin).map((key) => {
    const label = getRecordFacetLabel(section, key);
    if (RECORD_CODE_FACETS.includes(key)) return { input: "text", items: [], key, label };
    const unique = new Set(values[key] ?? []);
    for (const value of filters.facets?.[key] ?? []) unique.add(value);
    const items = [...unique].filter(Boolean).map((value) => ({
      label: RECORD_FACET_VALUE_LABELS[key]?.[value] ?? value,
      value,
    }));
    // A closed vocabulary arrives in the app's own order (stage flow, outcome order); anything the
    // data or a saved filter adds after it sorts by its label, as every data-derived facet does.
    if (!RECORD_ORDERED_FACETS.includes(key)) {
      items.sort((a, b) => a.label.localeCompare(b.label, undefined, { numeric: true }));
    }
    return {
      input: "select",
      items,
      key,
      label,
      searchable:
        key !== "unit" &&
        key !== "outputVariance" &&
        key !== "stage" &&
        key !== "hasScrap" &&
        key !== "available",
    };
  });
}

export function getRecordFacetQueries(filters: OperationalFilters, key: RecordFacetKey) {
  const selected = filters.facets?.[key] ?? [];
  if (!RECORD_CODE_FACETS.includes(key)) return selected;
  return selected
    .flatMap((value) => value.split(","))
    .map((value) => value.trim())
    .filter(Boolean);
}

export function getOperationalFilterCount(
  filters: OperationalFilters,
  keys: readonly RecordFacetKey[]
) {
  return (
    Number(Boolean(filters.from || filters.to)) +
    Number(Boolean(filters.lengthMin || filters.lengthMax)) +
    Number(Boolean(filters.heightMin || filters.heightMax)) +
    keys.filter((key) => getRecordFacetQueries(filters, key).length > 0).length
  );
}
