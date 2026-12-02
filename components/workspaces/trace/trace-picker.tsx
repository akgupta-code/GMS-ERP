"use client";

import { type ReactNode, useCallback } from "react";
import { AsyncOptionCombobox } from "@/components/forms/fields/async-option-combobox";
import type { PagedOptionFetcher } from "@/hooks/use-paged-option-search";
import type { TracePickerOption } from "@/types/trace";

export interface TracePickerConfig {
  ariaLabel: string;
  emptyText: string;
  getOptionLabel: (option: TracePickerOption) => string;
  getOptionValue: (option: TracePickerOption) => string;
  placeholder: string;
  renderOption: (option: TracePickerOption) => ReactNode;
}

interface TracePickerProps {
  config: TracePickerConfig;
  fetcher: PagedOptionFetcher<TracePickerOption>;
  onChange: (value: string) => void;
  queryKey: (search: string) => readonly unknown[];
  value: string;
}

/** The trace page's one record picker, shared by every mode. */
export function TracePicker({ config, fetcher, onChange, queryKey, value }: TracePickerProps) {
  const handleChange = useCallback((next: string | null) => onChange(next ?? ""), [onChange]);
  return (
    <AsyncOptionCombobox
      aria-label={config.ariaLabel}
      emptyText={config.emptyText}
      fetcher={fetcher}
      getOptionLabel={config.getOptionLabel}
      getOptionValue={config.getOptionValue}
      onChange={handleChange}
      placeholder={config.placeholder}
      queryKey={queryKey}
      renderOption={config.renderOption}
      selected={value === "" ? [] : [{ code: value }]}
      value={value === "" ? null : value}
    />
  );
}
