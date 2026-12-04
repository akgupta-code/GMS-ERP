"use client";

import { ArrowRightIcon, SearchIcon } from "lucide-react";
import {
  type ChangeEvent,
  type FormEvent,
  type KeyboardEvent,
  type RefObject,
  useCallback,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { DatePicker } from "@/components/forms/fields/date-picker";
import { RecordFilterField } from "@/components/forms/fields/record-filter-field";
import { DaybookFiltersSheet } from "@/components/sheets/daybook-filters-sheet";
import { SearchHelpButton } from "@/components/tables/shared/search-help-button";
import { Field, FieldLabel } from "@/components/ui/field";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  type DaybookAppliedFilter,
  DaybookAppliedFilters,
} from "@/components/workspaces/daybook/daybook-applied-filters";
import { DAYBOOK_SEARCH_MAX_LENGTH } from "@/constants/daybook";
import { DAYBOOK_SEARCH_HELP, type SearchHelpEntry } from "@/constants/search-help";
import {
  countDaybookSheetFilters,
  type DaybookFeedPanelFilters,
  EMPTY_DAYBOOK_FEED_PANEL_FILTERS,
} from "@/lib/daybook/feed-filters";
import type {
  DaybookAttention,
  DaybookAttentionCounts,
  DaybookFeedFilters,
  DaybookFilterOptions,
} from "@/types/daybook";
import { formatDisplayDate } from "@/utils/format-date";

const ALL = "all";

const ATTENTION_OPTIONS: readonly { label: string; value: DaybookAttention }[] = [
  { label: "Changed", value: "changed" },
  { label: "New", value: "unviewed" },
  { label: "Has photos", value: "photos" },
  { label: "Has accounting note", value: "note" },
];

function isAttention(value: unknown): value is DaybookAttention {
  return ATTENTION_OPTIONS.some((option) => option.value === value);
}

interface DaybookSearchFieldProps {
  /** The `?` entry, shown while the draft is empty. */
  help?: SearchHelpEntry;
  inputRef?: RefObject<HTMLInputElement | null>;
  /** The list's name, for the label and placeholder: "entries" or "history". */
  label: string;
  /** Commits the search: on submit, or at once when the box is cleared. */
  onSearch: (value: string) => void;
  /** Whether `/` focuses this field, so the field advertises the shortcut. */
  shortcut?: boolean;
  /** The committed search the list shows; the draft follows it when it changes outside. */
  value: string;
}

/**
 * The search box of the feed and History, styled and behaving as the record tables' search: it holds a draft
 * and commits it on submit, or at once when cleared. Escape drops an uncommitted draft, else clears the search.
 */
export function DaybookSearchField({
  help,
  inputRef,
  label,
  onSearch,
  shortcut = false,
  value,
}: DaybookSearchFieldProps) {
  const [draft, setDraft] = useState(value);
  const [shownValue, setShownValue] = useState(value);
  const inputNodeRef = useRef<HTMLInputElement | null>(null);

  // A submitted search or an outside reset (clear all, a filter reset, another list) moves the committed value;
  // the draft follows it during render, without an effect.
  if (value !== shownValue) {
    setShownValue(value);
    setDraft(value);
  }

  const setInput = useCallback(
    (node: HTMLInputElement | null) => {
      inputNodeRef.current = node;
      if (inputRef) inputRef.current = node;
    },
    [inputRef]
  );

  const handleChange = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      const next = event.target.value;
      setDraft(next);
      if (next === "" && value !== "") {
        onSearch("");
      }
    },
    [onSearch, value]
  );

  const handleSubmit = useCallback(
    (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      if (draft.trim() === value.trim()) {
        return;
      }
      // On touch devices the on-screen keyboard would cover the results the search just revealed.
      if (window.matchMedia("(pointer: coarse)").matches) {
        inputNodeRef.current?.blur();
      }
      onSearch(draft);
    },
    [draft, onSearch, value]
  );

  const handleKeyDown = useCallback(
    (event: KeyboardEvent<HTMLInputElement>) => {
      if (event.key !== "Escape") return;
      if (draft !== value) {
        event.preventDefault();
        setDraft(value);
      } else if (value !== "") {
        event.preventDefault();
        onSearch("");
      }
    },
    [draft, onSearch, value]
  );

  // The submit only appears while the draft holds a search the list has not run yet, so the idle input keeps the
  // addon's muted look instead of showing a disabled block.
  const search = draft.trim();
  const showSubmit = search !== "" && search !== value.trim();

  return (
    <search className="block w-full min-w-0 sm:w-80">
      <form onSubmit={handleSubmit}>
        <InputGroup className="erp-record-search max-md:pl-[5px]">
          <InputGroupAddon className="hidden md:flex">
            <SearchIcon />
          </InputGroupAddon>
          <InputGroupInput
            aria-keyshortcuts={shortcut ? "/" : undefined}
            aria-label={`Search ${label}`}
            autoComplete="off"
            enterKeyHint="search"
            maxLength={DAYBOOK_SEARCH_MAX_LENGTH}
            onChange={handleChange}
            onKeyDown={handleKeyDown}
            placeholder={`Search ${label}…`}
            ref={setInput}
            spellCheck={false}
            value={draft}
          />
          {showSubmit ? (
            <InputGroupAddon align="inline-end">
              <InputGroupButton
                aria-label="Search"
                className="p-0 md:px-2"
                type="submit"
                variant="default"
              >
                <ArrowRightIcon className="md:hidden" />
                <span className="hidden md:inline">Search</span>
              </InputGroupButton>
            </InputGroupAddon>
          ) : null}
          {help === undefined || draft !== "" ? null : <SearchHelpButton entry={help} />}
        </InputGroup>
      </form>
    </search>
  );
}

interface DaybookFeedPanelFieldsProps {
  counts: DaybookAttentionCounts | undefined;
  draft: DaybookFeedPanelFilters;
  isAdmin: boolean;
  onChange: (draft: DaybookFeedPanelFilters) => void;
  options: DaybookFilterOptions | undefined;
}

/** The Filters panel's fields: type, author, jump to day and, for an administrator, review. */
function DaybookFeedPanelFields({
  counts,
  draft,
  isAdmin,
  onChange,
  options,
}: DaybookFeedPanelFieldsProps) {
  const dayId = useId();
  const reviewId = useId();
  const typeItems = [
    { label: "All types", value: ALL },
    ...(options?.types ?? []).map((option) => ({ label: option.label, value: option.key })),
  ];
  const authorItems = [
    { label: "All authors", value: ALL },
    ...(options?.pendingAuthors ?? []).map((option) => ({
      label: option.label,
      value: option.key,
    })),
  ];
  const reviewItems = [{ label: "All entries", value: ALL }, ...ATTENTION_OPTIONS];

  const changeType = useCallback(
    (value: string | null) =>
      onChange({ ...draft, typeKey: value && value !== ALL ? value : null }),
    [draft, onChange]
  );
  const changeAuthor = useCallback(
    (value: string | null) =>
      onChange({ ...draft, authorId: value && value !== ALL ? value : null }),
    [draft, onChange]
  );
  const changeDay = useCallback(
    (value: string) => onChange({ ...draft, onOrBefore: value || null }),
    [draft, onChange]
  );
  const changeReview = useCallback(
    (value: string | null) =>
      onChange({
        ...draft,
        attention: value && value !== ALL && isAttention(value) ? value : null,
      }),
    [draft, onChange]
  );

  return (
    <>
      <RecordFilterField
        filter={{ defaultValue: ALL, items: typeItems, label: "Type" }}
        onValueChange={changeType}
        value={draft.typeKey ?? ALL}
      />
      <RecordFilterField
        filter={{ defaultValue: ALL, items: authorItems, label: "Author" }}
        onValueChange={changeAuthor}
        value={draft.authorId ?? ALL}
      />
      <Field>
        <FieldLabel htmlFor={dayId}>Jump to day</FieldLabel>
        <DatePicker id={dayId} onChange={changeDay} value={draft.onOrBefore ?? ""} />
      </Field>
      {isAdmin ? (
        <Field>
          <FieldLabel htmlFor={reviewId}>Review</FieldLabel>
          <Select items={reviewItems} onValueChange={changeReview} value={draft.attention ?? ALL}>
            <SelectTrigger className="w-full" id={reviewId}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent alignItemWithTrigger={false} className="erp-mobile-filter-options">
              <SelectGroup>
                {reviewItems.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                    {counts && isAttention(item.value) ? (
                      <span className="text-muted-foreground tabular-nums">
                        {counts[item.value]}
                      </span>
                    ) : null}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </Field>
      ) : null}
    </>
  );
}

/** The feed's applied chips in the order the panel reads: search, type, author, day, review. */
function getFeedAppliedFilters(
  filters: DaybookFeedFilters,
  options: DaybookFilterOptions | undefined
): DaybookAppliedFilter<DaybookFeedFilters>[] {
  const { attention, authorId, onOrBefore, search, typeKey } = filters;
  const applied: DaybookAppliedFilter<DaybookFeedFilters>[] = [];
  const trimmedSearch = search.trim();
  if (trimmedSearch) {
    applied.push({
      clear: (values) => ({ ...values, search: "" }),
      id: "search",
      label: `Search: ${trimmedSearch}`,
    });
  }
  if (typeKey !== null) {
    const label = options?.types.find((option) => option.key === typeKey)?.label ?? typeKey;
    applied.push({
      clear: (values) => ({ ...values, typeKey: null }),
      id: "type",
      label: `Type: ${label}`,
    });
  }
  if (authorId !== null) {
    const label =
      options?.pendingAuthors.find((option) => option.key === authorId)?.label ?? authorId;
    applied.push({
      clear: (values) => ({ ...values, authorId: null }),
      id: "author",
      label: `Author: ${label}`,
    });
  }
  if (onOrBefore !== null) {
    applied.push({
      clear: (values) => ({ ...values, onOrBefore: null }),
      id: "day",
      label: `Jump to day: ${formatDisplayDate(onOrBefore)}`,
    });
  }
  if (attention !== null) {
    const label =
      ATTENTION_OPTIONS.find((option) => option.value === attention)?.label ?? attention;
    applied.push({
      clear: (values) => ({ ...values, attention: null }),
      id: "review",
      label: `Review: ${label}`,
    });
  }
  return applied;
}

interface DaybookFeedToolbarProps {
  /** The administrator's attention counts; undefined for an employee or while loading. */
  counts: DaybookAttentionCounts | undefined;
  filters: DaybookFeedFilters;
  isAdmin: boolean;
  onChange: (filters: DaybookFeedFilters) => void;
  options: DaybookFilterOptions | undefined;
  /** `/` focuses the search through this ref. */
  searchRef: RefObject<HTMLInputElement | null>;
}

/**
 * The feed's search and Filters panel on one row, as the record tables lay theirs out, with the applied
 * filters as chips below. The search reaches the feed on submit or clear; the panel's draft applies on Apply.
 */
export function DaybookFeedToolbar({
  counts,
  filters,
  isAdmin,
  onChange,
  options,
  searchRef,
}: DaybookFeedToolbarProps) {
  const panel = useMemo<DaybookFeedPanelFilters>(
    () => ({
      attention: filters.attention,
      authorId: filters.authorId,
      onOrBefore: filters.onOrBefore,
      typeKey: filters.typeKey,
    }),
    [filters.attention, filters.authorId, filters.onOrBefore, filters.typeKey]
  );
  const applied = useMemo(() => getFeedAppliedFilters(filters, options), [filters, options]);
  const setSearch = useCallback(
    (search: string) => onChange({ ...filters, search: search.trim() }),
    [filters, onChange]
  );
  const applyPanel = useCallback(
    (values: DaybookFeedPanelFilters) => onChange({ ...filters, ...values }),
    [filters, onChange]
  );
  const renderFields = useCallback(
    (draft: DaybookFeedPanelFilters, setDraft: (next: DaybookFeedPanelFilters) => void) => (
      <DaybookFeedPanelFields
        counts={counts}
        draft={draft}
        isAdmin={isAdmin}
        onChange={setDraft}
        options={options}
      />
    ),
    [counts, isAdmin, options]
  );

  return (
    <>
      <div className="erp-record-controls flex shrink-0 flex-wrap items-center gap-2">
        <DaybookSearchField
          help={DAYBOOK_SEARCH_HELP}
          inputRef={searchRef}
          label="entries"
          onSearch={setSearch}
          shortcut
          value={filters.search}
        />
        <DaybookFiltersSheet
          applied={panel}
          cleared={EMPTY_DAYBOOK_FEED_PANEL_FILTERS}
          countFilters={countDaybookSheetFilters}
          label="entries"
          onApply={applyPanel}
          renderFields={renderFields}
        />
      </div>
      <DaybookAppliedFilters applied={applied} onChange={onChange} values={filters} />
    </>
  );
}
