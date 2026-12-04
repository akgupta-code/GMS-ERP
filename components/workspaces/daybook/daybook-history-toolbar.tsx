"use client";

import { useCallback, useId, useMemo } from "react";
import { DatePicker } from "@/components/forms/fields/date-picker";
import { RecordFilterField } from "@/components/forms/fields/record-filter-field";
import { DaybookFiltersSheet } from "@/components/sheets/daybook-filters-sheet";
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field";
import {
  type DaybookAppliedFilter,
  DaybookAppliedFilters,
} from "@/components/workspaces/daybook/daybook-applied-filters";
import { DaybookSearchField } from "@/components/workspaces/daybook/daybook-feed-toolbar";
import { DAYBOOK_SEARCH_HELP } from "@/constants/search-help";
import { dateRangeLabel } from "@/utils/applied-record-filters";

const ALL = "all";

export interface DaybookHistoryOption {
  label: string;
  value: string;
}

/** The History filters: the search, and the panel's type, author and date range. */
export interface DaybookHistoryFilters {
  authorId: string;
  /** The entry-date range, `YYYY-MM-DD` or empty. */
  from: string;
  search: string;
  to: string;
  typeKey: string;
}

type DaybookHistoryPanelFilters = Omit<DaybookHistoryFilters, "search">;

/** The Filters panel with no choice set. */
const EMPTY_HISTORY_PANEL_FILTERS: DaybookHistoryPanelFilters = {
  authorId: ALL,
  from: "",
  to: "",
  typeKey: ALL,
};

function countHistoryPanelFilters(values: DaybookHistoryPanelFilters): number {
  return [
    values.typeKey !== ALL,
    values.authorId !== ALL,
    values.from !== "",
    values.to !== "",
  ].filter(Boolean).length;
}

function optionLabel(items: DaybookHistoryOption[], value: string): string {
  return items.find((item) => item.value === value)?.label ?? value;
}

interface DaybookDateRangeFieldsProps {
  onChange: (values: DaybookHistoryPanelFilters) => void;
  values: DaybookHistoryPanelFilters;
}

/** The entry-date range, From and To, in the record tables' date range look. */
function DaybookDateRangeFields({ onChange, values }: DaybookDateRangeFieldsProps) {
  const id = useId();
  const { from, to } = values;
  const reversed = Boolean(from && to && from > to);
  const changeFrom = useCallback(
    (value: string) => onChange({ ...values, from: value }),
    [onChange, values]
  );
  const changeTo = useCallback(
    (value: string) => onChange({ ...values, to: value }),
    [onChange, values]
  );
  return (
    <FieldSet className="gap-3">
      <FieldLegend variant="label">Date</FieldLegend>
      <FieldGroup className="grid grid-cols-2 gap-3">
        <Field className="min-w-0">
          <FieldLabel htmlFor={`${id}-from`}>From</FieldLabel>
          <DatePicker className="min-w-0" id={`${id}-from`} onChange={changeFrom} value={from} />
        </Field>
        <Field className="min-w-0" data-invalid={reversed}>
          <FieldLabel htmlFor={`${id}-to`}>To</FieldLabel>
          <DatePicker
            aria-describedby={reversed ? `${id}-error` : undefined}
            aria-invalid={reversed}
            className="min-w-0"
            id={`${id}-to`}
            min={from || undefined}
            onChange={changeTo}
            value={to}
          />
        </Field>
      </FieldGroup>
      {reversed ? (
        <FieldError id={`${id}-error`}>Choose a To date on or after the From date.</FieldError>
      ) : null}
    </FieldSet>
  );
}

interface DaybookHistoryPanelFieldsProps {
  authorItems: DaybookHistoryOption[];
  draft: DaybookHistoryPanelFilters;
  onChange: (draft: DaybookHistoryPanelFilters) => void;
  typeItems: DaybookHistoryOption[];
}

/** The Filters panel's fields: type, author and the date range. */
function DaybookHistoryPanelFields({
  authorItems,
  draft,
  onChange,
  typeItems,
}: DaybookHistoryPanelFieldsProps) {
  const changeType = useCallback(
    (value: string | null) => onChange({ ...draft, typeKey: value ?? ALL }),
    [draft, onChange]
  );
  const changeAuthor = useCallback(
    (value: string | null) => onChange({ ...draft, authorId: value ?? ALL }),
    [draft, onChange]
  );
  return (
    <>
      <RecordFilterField
        filter={{ defaultValue: ALL, items: typeItems, label: "Type" }}
        onValueChange={changeType}
        value={draft.typeKey}
      />
      <RecordFilterField
        filter={{ defaultValue: ALL, items: authorItems, label: "Author" }}
        onValueChange={changeAuthor}
        value={draft.authorId}
      />
      <DaybookDateRangeFields onChange={onChange} values={draft} />
    </>
  );
}

/** The applied chips of History in the order the panel reads: search, type, author, done range. */
function getHistoryAppliedFilters(
  filters: DaybookHistoryFilters,
  typeItems: DaybookHistoryOption[],
  authorItems: DaybookHistoryOption[]
): DaybookAppliedFilter<DaybookHistoryFilters>[] {
  const { authorId, from, search, to, typeKey } = filters;
  const applied: DaybookAppliedFilter<DaybookHistoryFilters>[] = [];
  const trimmedSearch = search.trim();
  if (trimmedSearch) {
    applied.push({
      clear: (values) => ({ ...values, search: "" }),
      id: "search",
      label: `Search: ${trimmedSearch}`,
    });
  }
  if (typeKey !== ALL) {
    applied.push({
      clear: (values) => ({ ...values, typeKey: ALL }),
      id: "type",
      label: `Type: ${optionLabel(typeItems, typeKey)}`,
    });
  }
  if (authorId !== ALL) {
    applied.push({
      clear: (values) => ({ ...values, authorId: ALL }),
      id: "author",
      label: `Author: ${optionLabel(authorItems, authorId)}`,
    });
  }
  if (from || to) {
    applied.push({
      clear: (values) => ({ ...values, from: "", to: "" }),
      id: "date",
      label: `Date: ${dateRangeLabel({ from, to })}`,
    });
  }
  return applied;
}

interface DaybookHistoryToolbarProps {
  authorItems: DaybookHistoryOption[];
  filters: DaybookHistoryFilters;
  onChange: (filters: DaybookHistoryFilters) => void;
  typeItems: DaybookHistoryOption[];
}

/**
 * History's search and Filters panel on one row, as the record tables lay theirs out, with the applied
 * filters as chips below. The search commits on submit or clear; the panel's draft applies on Apply.
 */
export function DaybookHistoryToolbar({
  authorItems,
  filters,
  onChange,
  typeItems,
}: DaybookHistoryToolbarProps) {
  const panel = useMemo<DaybookHistoryPanelFilters>(
    () => ({
      authorId: filters.authorId,
      from: filters.from,
      to: filters.to,
      typeKey: filters.typeKey,
    }),
    [filters.authorId, filters.from, filters.to, filters.typeKey]
  );
  const applied = useMemo(
    () => getHistoryAppliedFilters(filters, typeItems, authorItems),
    [authorItems, filters, typeItems]
  );
  const setSearch = useCallback(
    (search: string) => onChange({ ...filters, search: search.trim() }),
    [filters, onChange]
  );
  const applyPanel = useCallback(
    (values: DaybookHistoryPanelFilters) => onChange({ ...filters, ...values }),
    [filters, onChange]
  );
  const renderFields = useCallback(
    (draft: DaybookHistoryPanelFilters, setDraft: (next: DaybookHistoryPanelFilters) => void) => (
      <DaybookHistoryPanelFields
        authorItems={authorItems}
        draft={draft}
        onChange={setDraft}
        typeItems={typeItems}
      />
    ),
    [authorItems, typeItems]
  );

  return (
    <>
      <div className="erp-record-controls flex shrink-0 flex-wrap items-center gap-2">
        <DaybookSearchField
          help={DAYBOOK_SEARCH_HELP}
          label="history"
          onSearch={setSearch}
          value={filters.search}
        />
        <DaybookFiltersSheet
          applied={panel}
          cleared={EMPTY_HISTORY_PANEL_FILTERS}
          countFilters={countHistoryPanelFilters}
          label="history"
          onApply={applyPanel}
          renderFields={renderFields}
        />
      </div>
      <DaybookAppliedFilters applied={applied} onChange={onChange} values={filters} />
    </>
  );
}
