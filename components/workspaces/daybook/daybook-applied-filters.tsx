"use client";

import { XIcon } from "lucide-react";
import { useCallback } from "react";
import { AppliedFilterChip } from "@/components/tables/shared/applied-record-filters";
import { Button } from "@/components/ui/button";

/** One applied filter as a chip: its label, and how it clears its part of the values. */
export interface DaybookAppliedFilter<T> {
  clear: (values: T) => T;
  id: string;
  label: string;
}

interface DaybookAppliedFiltersProps<T> {
  applied: DaybookAppliedFilter<T>[];
  onChange: (values: T) => void;
  values: T;
}

/** The Day Book's applied-filter chips, with Clear all once more than one is applied. */
export function DaybookAppliedFilters<T>({
  applied,
  onChange,
  values,
}: DaybookAppliedFiltersProps<T>) {
  const remove = useCallback(
    (filter: DaybookAppliedFilter<T>) => onChange(filter.clear(values)),
    [onChange, values]
  );
  const clearAll = useCallback(
    () => onChange(applied.reduce((current, filter) => filter.clear(current), values)),
    [applied, onChange, values]
  );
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
