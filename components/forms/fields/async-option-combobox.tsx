"use client";

import {
  type ComboboxItemCollection,
  Combobox as ComboboxPrimitive,
} from "@base-ui/react/combobox";
import {
  type KeyboardEvent,
  type ReactNode,
  type UIEvent,
  useCallback,
  useMemo,
  useState,
} from "react";
import {
  Combobox,
  ComboboxChip,
  ComboboxChips,
  ComboboxChipsInput,
  ComboboxCollection,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxGroup,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
  ComboboxTrigger,
  ComboboxValue,
  useComboboxAnchor,
} from "@/components/ui/combobox";
import { Spinner } from "@/components/ui/spinner";
import { type PagedOptionFetcher, usePagedOptionSearch } from "@/hooks/use-paged-option-search";

/** How close to the list's end a scroll must come before the next page is asked for. */
const NEXT_PAGE_THRESHOLD_PX = 64;
/**
 * `createItems` cannot accept a generic item type, because it cannot inspect a shape it does not
 * know to rule out a group; a picker's rows are always plain options, so it is called through
 * this narrower signature.
 */
const createOptionItems = ComboboxPrimitive.createItems as unknown as <Item>(
  data: readonly Item[],
  options: { getLabel: (item: Item) => string; getValue: (item: Item) => string }
) => ComboboxItemCollection<Item, string>;
/** The closed single-choice picker's trigger, styled like the `Select` triggers beside it. */
const TRIGGER_CLASS =
  "flex h-8 w-full min-w-0 items-center justify-between gap-1.5 rounded-none border border-input bg-transparent py-2 pr-2 pl-2.5 text-xs whitespace-nowrap transition-colors outline-none select-none focus-visible:border-ring focus-visible:ring-1 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 data-placeholder:text-muted-foreground max-md:min-h-12 dark:bg-input/30 dark:hover:bg-input/50";

interface AsyncOptionComboboxBaseProps<T> {
  /** Identifies the picker to assistive technology; it is the trigger's only text. */
  "aria-label": string;
  disabled?: boolean;
  /** What an empty first page reads. The caller passes the copy it showed before. */
  emptyText: string;
  /** Reads one page of matches; the hook debounces the search and keeps the previous rows. */
  fetcher: PagedOptionFetcher<T>;
  /** The plain-text label the closed picker and its chips show. */
  getOptionLabel: (option: T) => string;
  /** The value the picker reports and stores for one option. */
  getOptionValue: (option: T) => string;
  /** The id the caller's label points at. */
  id?: string;
  pageSize?: number;
  /** What the search box and an unchosen trigger read. */
  placeholder: string;
  /** The picker's key for a search; see `usePagedOptionSearch`. */
  queryKey: (search: string) => readonly unknown[];
  renderOption: (option: T) => ReactNode;
  /** The chosen options, so a choice stays labelled after its page is no longer loaded. */
  selected: readonly T[];
}

export interface AsyncOptionComboboxSingleProps<T> extends AsyncOptionComboboxBaseProps<T> {
  multiple?: false;
  onChange: (value: string | null) => void;
  /** `""` counts as no choice, so a blank draft value needs no conversion. */
  value: string | null;
}

export interface AsyncOptionComboboxMultipleProps<T> extends AsyncOptionComboboxBaseProps<T> {
  multiple: true;
  onChange: (values: string[]) => void;
  value: readonly string[];
}

export type AsyncOptionComboboxProps<T> =
  | AsyncOptionComboboxSingleProps<T>
  | AsyncOptionComboboxMultipleProps<T>;

/**
 * A picker whose options are read a page at a time: the first page loads when it opens, typing
 * searches on the server after a short debounce, and the list asks for the next page when it is
 * scrolled to the end. A fetch in flight shows a spinner and nothing else.
 */
export function AsyncOptionCombobox<T>(props: AsyncOptionComboboxProps<T>) {
  const anchor = useComboboxAnchor();
  const [open, setOpen] = useState(false);
  const options = usePagedOptionSearch<T>({
    enabled: open,
    fetcher: props.fetcher,
    pageSize: props.pageSize,
    queryKey: props.queryKey,
  });
  const { getOptionLabel, getOptionValue } = props;
  const items = useMemo(
    () =>
      createOptionItems<T>(options.rows, {
        getLabel: getOptionLabel,
        getValue: getOptionValue,
      }),
    [getOptionLabel, getOptionValue, options.rows]
  );
  const labels = useMemo(() => {
    const byValue = new Map<string, string>();
    for (const option of [...props.selected, ...options.rows]) {
      byValue.set(getOptionValue(option), getOptionLabel(option));
    }
    return byValue;
  }, [getOptionLabel, getOptionValue, options.rows, props.selected]);
  const labelOf = useCallback(
    (optionValue: string) => labels.get(optionValue) ?? optionValue,
    [labels]
  );

  const changeOpen = useCallback(
    (next: boolean) => {
      setOpen(next);
      if (!next) {
        // A fresh open starts from the first page of an empty search, as the picker did before.
        options.setSearch("");
      }
    },
    [options.setSearch]
  );
  const changeInput = useCallback((next: string) => options.setSearch(next), [options.setSearch]);
  /**
   * Picking an option from a filtered list closes the popup, and Base UI treats Escape on a closed
   * combobox as "clear the selection" — it would wipe every chosen value, not just dismiss a
   * popup. While the popup is closed there is nothing for Escape to dismiss, so the key is stopped
   * before the combobox's own handler sees it.
   */
  const handleKeyDownCapture = useCallback(
    (event: KeyboardEvent<HTMLElement>) => {
      if (event.key === "Escape" && !open) {
        event.stopPropagation();
      }
    },
    [open]
  );
  const handleScroll = useCallback(
    (event: UIEvent<HTMLDivElement>) => {
      if (!(options.hasNextPage && !options.isFetchingNextPage) || options.isPlaceholderData) {
        return;
      }
      const list = event.currentTarget;
      const remaining = list.scrollHeight - list.scrollTop - list.clientHeight;
      if (remaining > NEXT_PAGE_THRESHOLD_PX) {
        return;
      }
      options.fetchNextPage().catch(() => undefined);
    },
    [
      options.fetchNextPage,
      options.hasNextPage,
      options.isFetchingNextPage,
      options.isPlaceholderData,
    ]
  );

  const results = (
    <>
      <ComboboxEmpty>
        {options.isLoading ? <Spinner className="size-3 text-muted-foreground" /> : props.emptyText}
      </ComboboxEmpty>
      <ComboboxList onScroll={handleScroll}>
        <ComboboxGroup>
          <ComboboxCollection>
            {(option: T) => (
              <ComboboxItem key={getOptionValue(option)} value={getOptionValue(option)}>
                {props.renderOption(option)}
              </ComboboxItem>
            )}
          </ComboboxCollection>
        </ComboboxGroup>
        {options.isFetchingNextPage ? (
          <div className="flex justify-center py-2">
            <Spinner className="size-3 text-muted-foreground" />
          </div>
        ) : null}
      </ComboboxList>
    </>
  );

  if (props.multiple === true) {
    return (
      <Combobox
        disabled={props.disabled}
        filter={null}
        inputValue={options.search}
        items={items}
        multiple
        onInputValueChange={changeInput}
        onOpenChange={changeOpen}
        onValueChange={props.onChange}
        open={open}
        value={[...props.value]}
      >
        <ComboboxChips className="w-full" onKeyDownCapture={handleKeyDownCapture} ref={anchor}>
          <ComboboxValue>
            {(values: string[]) =>
              values.map((optionValue) => (
                <ComboboxChip
                  aria-label={labelOf(optionValue)}
                  className="max-w-full"
                  key={optionValue}
                >
                  <span className="truncate">{labelOf(optionValue)}</span>
                </ComboboxChip>
              ))
            }
          </ComboboxValue>
          <ComboboxChipsInput
            aria-label={props["aria-label"]}
            id={props.id}
            placeholder={props.placeholder}
          />
        </ComboboxChips>
        <ComboboxContent anchor={anchor} className="erp-mobile-options">
          {results}
        </ComboboxContent>
      </Combobox>
    );
  }

  const selectedValue = props.value === "" ? null : props.value;
  return (
    <Combobox
      disabled={props.disabled}
      filter={null}
      inputValue={options.search}
      items={items}
      onInputValueChange={changeInput}
      onOpenChange={changeOpen}
      onValueChange={props.onChange}
      open={open}
      value={selectedValue}
    >
      <ComboboxTrigger
        aria-label={props["aria-label"]}
        className={TRIGGER_CLASS}
        disabled={props.disabled}
        id={props.id}
      >
        <ComboboxValue>
          {(chosen: string | null) =>
            chosen === null ? (
              <span className="truncate text-muted-foreground">{props.placeholder}</span>
            ) : (
              <span className="flex-1 truncate text-left">{labelOf(chosen)}</span>
            )
          }
        </ComboboxValue>
      </ComboboxTrigger>
      <ComboboxContent className="erp-mobile-options">
        <ComboboxInput
          aria-label={props.placeholder}
          placeholder={props.placeholder}
          showTrigger={false}
        />
        {results}
      </ComboboxContent>
    </Combobox>
  );
}
