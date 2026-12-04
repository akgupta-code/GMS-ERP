"use client";

import { XIcon } from "lucide-react";
import { useCallback } from "react";
import { Button } from "@/components/ui/button";
import type { AppliedRecordFilter, RecordFacetDefinition } from "@/types/record-filters";
import type { TableFilters } from "@/types/record-table";
import { getAppliedRecordFilters, removeAppliedRecordFilter } from "@/utils/applied-record-filters";

interface AppliedFilterChipProps<T extends { id: string; label: string }> {
  filter: T;
  onRemove: (filter: T) => void;
}

/** One applied filter as a chip: its name and value, and a × that removes it. Shared with the Day Book. */
export function AppliedFilterChip<T extends { id: string; label: string }>({
  filter,
  onRemove,
}: AppliedFilterChipProps<T>) {
  const remove = useCallback(() => onRemove(filter), [filter, onRemove]);
  const separator = filter.label.indexOf(": ");
  const name = separator < 0 ? "" : filter.label.slice(0, separator);
  const value = separator < 0 ? filter.label : filter.label.slice(separator + 2);
  return (
    <Button
      aria-label={`Remove ${filter.label} filter`}
      className="h-7 max-w-full justify-start gap-0 overflow-hidden p-0 text-xs"
      onClick={remove}
      size="sm"
      type="button"
      variant="outline"
    >
      <span className="flex min-w-0 items-baseline gap-1.5 py-1 pl-2.5 text-left">
        {name ? <span className="shrink-0 font-normal text-muted-foreground">{name}</span> : null}
        <span className="min-w-0 truncate font-medium">{value}</span>
      </span>
      <span className="flex shrink-0 items-center self-stretch px-2 text-muted-foreground">
        <XIcon aria-hidden="true" />
      </span>
    </Button>
  );
}

interface AppliedRecordFiltersProps {
  dateLabel?: string;
  definitions: RecordFacetDefinition[];
  dimensions?: boolean;
  filters: TableFilters;
  onChange: (filters: TableFilters) => void;
  statusItems?: { label: string; value: string }[];
}

export function AppliedRecordFilters({
  dateLabel,
  definitions,
  dimensions,
  filters,
  onChange,
  statusItems,
}: AppliedRecordFiltersProps) {
  const applied = getAppliedRecordFilters(filters, definitions, {
    dateLabel,
    dimensions,
    statusItems,
  });
  const remove = useCallback(
    (filter: AppliedRecordFilter) => onChange(removeAppliedRecordFilter(filters, filter)),
    [filters, onChange]
  );
  const clearAll = useCallback(() => {
    onChange(applied.reduce(removeAppliedRecordFilter, filters));
  }, [applied, filters, onChange]);
  if (applied.length === 0) return null;
  return (
    <ul aria-label="Applied filters" className="-my-2 flex shrink-0 flex-wrap items-center gap-1.5">
      {applied.map((filter) => (
        <li className="min-w-0 max-w-full" key={filter.id}>
          <AppliedFilterChip filter={filter} onRemove={remove} />
        </li>
      ))}
      {applied.length > 1 ? (
        <li className="min-w-0">
          <Button
            aria-label="Clear all filters"
            className="h-7 border-destructive/25 text-xs dark:border-destructive/30"
            onClick={clearAll}
            size="sm"
            type="button"
            variant="destructive"
          >
            <XIcon aria-hidden="true" data-icon="inline-start" />
            Clear all
          </Button>
        </li>
      ) : null}
    </ul>
  );
}
