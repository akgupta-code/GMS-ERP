"use client";

import { type ChangeEvent, useCallback, useId, useMemo } from "react";
import { Button } from "@/components/ui/button";
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
  ComboboxTrigger,
} from "@/components/ui/combobox";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import type { RecordFacetDefinition } from "@/types/record-filters";
import type { TableFilters } from "@/types/record-table";

interface RecordFacetFieldProps {
  definition: RecordFacetDefinition;
  filters: TableFilters;
  onChange: (filters: TableFilters) => void;
}

export function RecordFacetField({ definition, filters, onChange }: RecordFacetFieldProps) {
  const id = useId();
  const selected = filters.facets?.[definition.key] ?? [];
  const labels = useMemo(
    () => new Map(definition.items.map((item) => [item.value, item.label])),
    [definition.items]
  );
  const itemLabel = useCallback((value: string) => labels.get(value) ?? value, [labels]);
  const changeValue = useCallback(
    (value: string[]) => {
      onChange({ ...filters, facets: { ...filters.facets, [definition.key]: value }, page: 1 });
    },
    [definition.key, filters, onChange]
  );
  const changeText = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      changeValue(event.target.value ? [event.target.value] : []);
    },
    [changeValue]
  );
  const selectedLabel = selected.map((value) => labels.get(value) ?? value).join(", ");
  return (
    <Field>
      <FieldLabel htmlFor={id}>{definition.label}</FieldLabel>
      {definition.input === "text" ? (
        <Input
          autoComplete="off"
          id={id}
          onChange={changeText}
          spellCheck={false}
          value={selected.join(", ")}
        />
      ) : (
        <Combobox
          items={definition.items.map((item) => item.value)}
          itemToStringLabel={itemLabel}
          itemToStringValue={itemLabel}
          multiple
          onValueChange={changeValue}
          value={selected}
        >
          <ComboboxTrigger
            aria-label={`${definition.label}: ${selectedLabel || "All"}`}
            id={id}
            render={<Button className="w-full justify-between" type="button" variant="outline" />}
          >
            <span className="truncate">{selectedLabel || "Any"}</span>
          </ComboboxTrigger>
          <ComboboxContent className="erp-mobile-options min-w-(--anchor-width)">
            {definition.searchable === false ? null : (
              <>
                <ComboboxInput
                  aria-label={`Search ${definition.label.toLowerCase()}`}
                  placeholder="Search…"
                  showTrigger={false}
                />
                <ComboboxEmpty>No matches.</ComboboxEmpty>
              </>
            )}
            <ComboboxList>
              {(value: string) => (
                <ComboboxItem key={value} value={value}>
                  {labels.get(value) ?? value}
                </ComboboxItem>
              )}
            </ComboboxList>
          </ComboboxContent>
        </Combobox>
      )}
    </Field>
  );
}
