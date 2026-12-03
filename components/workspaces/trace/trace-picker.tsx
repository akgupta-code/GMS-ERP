"use client";

import { CheckIcon, ChevronDownIcon } from "lucide-react";
import { type MouseEvent, type ReactNode, useCallback, useState } from "react";
import { OptionSearchInput } from "@/components/forms/fields/option-search-input";
import { Button } from "@/components/ui/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "@/components/ui/popover";
import { Spinner } from "@/components/ui/spinner";
import { type PagedOptionFetcher, usePagedOptionSearch } from "@/hooks/use-paged-option-search";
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

/** The closed picker's trigger, the same height and text size as the toolbar's other controls. */
const TRIGGER_CLASS =
  "flex h-11 w-full min-w-0 items-center justify-between gap-1.5 rounded-none border border-input bg-transparent py-2 pr-2 pl-2.5 text-sm whitespace-nowrap transition-colors outline-none select-none focus-visible:border-ring focus-visible:ring-1 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 data-placeholder:text-muted-foreground dark:bg-input/30 dark:hover:bg-input/50";

/** Wide enough for a search box beside its button and a full secondary line; never wider than the viewport. */
const POPOVER_CLASS =
  "erp-mobile-options w-(--anchor-width) min-w-[min(20rem,calc(100vw-2rem))] max-w-[calc(100vw-2rem)] gap-3 p-3";

/**
 * The trace page's one record picker, shared by every mode. Nothing is requested while the user
 * types: the Search button (or Enter) sends the search, and Load more asks for the next page.
 */
export function TracePicker({ config, fetcher, onChange, queryKey, value }: TracePickerProps) {
  const [open, setOpen] = useState(false);
  const options = usePagedOptionSearch<TracePickerOption>({
    enabled: open,
    fetcher,
    queryKey,
    searchDelayMs: 0,
  });
  const { rows, search, setSearch } = options;
  const chosenLabel = value === "" ? null : config.getOptionLabel({ code: value });

  const changeOpen = useCallback(
    (next: boolean) => {
      setOpen(next);
      if (!next) {
        // A fresh open starts from the first page of an empty search.
        setSearch("");
      }
    },
    [setSearch]
  );
  const choose = useCallback(
    (event: MouseEvent<HTMLButtonElement>) => {
      const optionValue = event.currentTarget.dataset.option;
      if (optionValue !== undefined) {
        onChange(optionValue);
        changeOpen(false);
      }
    },
    [changeOpen, onChange]
  );
  const loadMore = useCallback(() => {
    options.fetchNextPage().catch(() => undefined);
  }, [options.fetchNextPage]);

  let empty: ReactNode;
  if (options.error) {
    empty = (
      <EmptyHeader>
        <EmptyTitle>Results could not be loaded. Search again.</EmptyTitle>
      </EmptyHeader>
    );
  } else {
    empty = (
      <EmptyHeader>
        <EmptyDescription>{config.emptyText}</EmptyDescription>
      </EmptyHeader>
    );
  }

  return (
    <Popover onOpenChange={changeOpen} open={open}>
      <PopoverTrigger
        render={
          <button
            aria-label={config.ariaLabel}
            className={TRIGGER_CLASS}
            data-placeholder={chosenLabel === null ? "" : undefined}
            type="button"
          />
        }
      >
        <span className="flex-1 truncate text-left">{chosenLabel ?? config.placeholder}</span>
        <ChevronDownIcon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
      </PopoverTrigger>
      <PopoverContent align="start" className={POPOVER_CLASS}>
        <PopoverTitle className="sr-only">{config.ariaLabel}</PopoverTitle>
        <OptionSearchInput label={config.ariaLabel} onSearch={setSearch} value={search} />
        {rows.length > 0 ? (
          <ul aria-label={config.ariaLabel} className="max-h-72 divide-y overflow-y-auto border">
            {rows.map((option) => {
              const optionValue = config.getOptionValue(option);
              return (
                <li key={optionValue}>
                  <button
                    aria-current={optionValue === value ? "true" : undefined}
                    className="flex min-h-11 w-full items-center justify-between gap-3 whitespace-normal px-3 py-2.5 text-left text-xs hover:bg-muted focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring/50 md:min-h-10"
                    data-option={optionValue}
                    onClick={choose}
                    type="button"
                  >
                    <span className="min-w-0 flex-1">{config.renderOption(option)}</span>
                    {optionValue === value ? (
                      <CheckIcon aria-hidden="true" className="size-4 shrink-0" />
                    ) : null}
                  </button>
                </li>
              );
            })}
          </ul>
        ) : (
          <Empty className="border">
            {options.isLoading ? (
              <Spinner
                aria-label={`Loading ${config.ariaLabel.toLowerCase()}s`}
                className="size-3 text-muted-foreground"
              />
            ) : (
              empty
            )}
          </Empty>
        )}
        {options.hasNextPage ? (
          <Button
            className="w-full max-md:min-h-11"
            disabled={options.isFetchingNextPage}
            onClick={loadMore}
            type="button"
            variant="outline"
          >
            Load more
          </Button>
        ) : null}
      </PopoverContent>
    </Popover>
  );
}
