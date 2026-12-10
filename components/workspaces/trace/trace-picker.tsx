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

/** The closed picker's trigger, styled like the `Select` triggers beside it; 44px on mobile like the toolbar's other controls. */
const TRIGGER_CLASS =
  "flex h-8 w-full min-w-0 items-center justify-between gap-1.5 rounded-none border border-input bg-transparent py-2 pr-2 pl-2.5 text-xs whitespace-nowrap transition-colors outline-none select-none focus-visible:border-ring focus-visible:ring-1 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 data-placeholder:text-muted-foreground max-md:h-11 max-md:text-sm dark:bg-input/30 dark:hover:bg-input/50";

/** The option popover's default width and padding on desktop; on mobile it spans the full row between the gutters. */
const POPOVER_CLASS =
  "erp-mobile-options w-(--anchor-width) min-w-0 max-w-[calc(100vw-2rem)] max-md:w-[calc(100vw-2*var(--erp-mobile-gutter))] max-md:gap-3 max-md:p-3";

/**
 * The trace page's one record picker, shared by every mode. Nothing is requested while the user
 * types: the Search button (or Enter) sends the search, and Load more asks for the next page.
 */
export function TracePicker({ config, fetcher, onChange, queryKey, value }: TracePickerProps) {
  const [open, setOpen] = useState(false);
  // Each close starts a new search box, so its typed draft never outlives the list it was typed for.
  const [session, setSession] = useState(0);
  const options = usePagedOptionSearch<TracePickerOption>({
    enabled: open,
    fetcher,
    queryKey,
    searchDelayMs: 0,
  });
  const { refetch, rows, search, setSearch } = options;
  const chosenLabel = value === "" ? null : config.getOptionLabel({ code: value });

  const changeOpen = useCallback(
    (next: boolean) => {
      setOpen(next);
      if (!next) {
        // A fresh open starts from the first page of an empty search.
        setSearch("");
        setSession((current) => current + 1);
      }
    },
    [setSearch]
  );
  const retry = useCallback(() => {
    refetch().catch(() => undefined);
  }, [refetch]);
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
        <Button onClick={retry} size="sm" type="button" variant="outline">
          Retry
        </Button>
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
        <OptionSearchInput
          key={session}
          label={config.ariaLabel}
          onSearch={setSearch}
          value={search}
        />
        {rows.length > 0 ? (
          <ul aria-label={config.ariaLabel} className="max-h-72 divide-y overflow-y-auto border">
            {rows.map((option) => {
              const optionValue = config.getOptionValue(option);
              return (
                <li key={optionValue}>
                  <button
                    aria-current={optionValue === value ? "true" : undefined}
                    className="flex min-h-9 w-full items-center justify-between gap-2 whitespace-normal px-2 py-2 text-left text-xs hover:bg-muted focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring/50 max-md:min-h-11 max-md:gap-3 max-md:px-3 max-md:py-2.5"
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
