"use client";

import { CheckIcon, ChevronDownIcon } from "lucide-react";
import {
  type ChangeEvent,
  type KeyboardEvent,
  type MouseEvent,
  useCallback,
  useId,
  useMemo,
  useState,
} from "react";
import { useSessionUserId } from "@/components/providers/session-user-provider";
import { Button } from "@/components/ui/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "@/components/ui/popover";
import { Spinner } from "@/components/ui/spinner";
import { useMasterOptionSearch } from "@/queries/master-options/use-master-option-search";
import type { MasterOptionKind } from "@/types/master-option";

/** The closed picker's trigger, styled like the `Select` triggers beside it. */
const TRIGGER_CLASS =
  "flex h-8 w-full min-w-0 items-center justify-between gap-1.5 rounded-none border border-input bg-transparent py-2 pr-2 pl-2.5 text-xs whitespace-nowrap transition-colors outline-none select-none focus-visible:border-ring focus-visible:ring-1 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 data-placeholder:text-muted-foreground max-md:min-h-12 dark:bg-input/30 dark:hover:bg-input/50";

interface MasterOptionSelectProps {
  /** An optional "All …" row, shown when no option is chosen. */
  allLabel?: string;
  disabled?: boolean;
  /** Ids the caller has already chosen, left out of the page and the total. */
  exclude?: readonly string[];
  /** The id the caller's label points at. */
  id?: string;
  kind: MasterOptionKind;
  /** The field's label: the trigger's placeholder and the empty states' copy. */
  label: string;
  /** `""` counts as no choice, so a blank draft value needs no conversion. */
  onChange: (value: string, label: string) => void;
  /** The quarry whose colours are listed; required for the `colour` kind. */
  quarry?: string | null;
  /** The chosen option's label, so a choice shows even when it is on no loaded page. */
  selectedLabel?: string | null;
  /** A consumable type, as the processing form narrows its stock list. */
  type?: string | null;
  value: string;
}

/**
 * A master dropdown whose options are read from the server a page at a time: nothing is requested
 * while the user types, the Search button (or Enter) sends the search, and Load more asks for the
 * next page. The trigger shows the caller's label for the current choice, so a selection made
 * before its page was loaded still reads correctly.
 */
export function MasterOptionSelect({
  allLabel,
  disabled = false,
  exclude,
  id,
  kind,
  label,
  onChange,
  quarry = null,
  selectedLabel = null,
  type = null,
  value,
}: MasterOptionSelectProps) {
  const userId = useSessionUserId();
  const fallbackId = useId();
  const triggerId = id ?? fallbackId;
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [search, setSearch] = useState("");
  const params = useMemo(
    () => ({ exclude, kind, quarry, search, type }),
    [exclude, kind, quarry, search, type]
  );
  const options = useMasterOptionSearch({ enabled: open, params, userId });
  const rows = useMemo(
    () => options.data?.pages.flatMap((page) => page.rows) ?? [],
    [options.data]
  );

  const changeOpen = useCallback((next: boolean) => {
    setOpen(next);
    if (!next) {
      // A fresh open starts from the first page of an empty search.
      setInput("");
      setSearch("");
    }
  }, []);
  const runSearch = useCallback(() => setSearch(input.trim()), [input]);
  const submit = useCallback(
    (event: KeyboardEvent<HTMLInputElement>) => {
      if (event.key === "Enter") {
        // The popover is rendered inside the form, so Enter must never submit the record form.
        event.preventDefault();
        runSearch();
      }
    },
    [runSearch]
  );
  const choose = useCallback(
    (event: MouseEvent<HTMLButtonElement>) => {
      const optionId = event.currentTarget.dataset.option;
      const option = rows.find((row) => row.id === optionId);
      if (option) {
        onChange(option.id, option.label);
        changeOpen(false);
      }
    },
    [changeOpen, onChange, rows]
  );
  const chooseAll = useCallback(() => {
    onChange("", "");
    changeOpen(false);
  }, [changeOpen, onChange]);
  const changeInput = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => setInput(event.target.value),
    []
  );
  const loadMore = useCallback(() => {
    options.fetchNextPage().catch(() => undefined);
  }, [options.fetchNextPage]);

  let triggerLabel: string;
  if (selectedLabel) {
    triggerLabel = selectedLabel;
  } else if (allLabel && value === "") {
    triggerLabel = allLabel;
  } else {
    triggerLabel = `Select ${label.toLowerCase()}…`;
  }

  let empty: React.ReactNode;
  if (options.error) {
    empty = (
      <EmptyHeader>
        <EmptyTitle>{label} could not be loaded.</EmptyTitle>
      </EmptyHeader>
    );
  } else if (search) {
    empty = (
      <EmptyHeader>
        <EmptyTitle>No matching {label.toLowerCase()}.</EmptyTitle>
        <EmptyDescription>Try another {label.toLowerCase()}.</EmptyDescription>
      </EmptyHeader>
    );
  } else {
    empty = (
      <EmptyHeader>
        <EmptyDescription>Add a {label.toLowerCase()} in Master data first.</EmptyDescription>
      </EmptyHeader>
    );
  }

  return (
    <Popover onOpenChange={changeOpen} open={open}>
      <PopoverTrigger
        render={
          <button
            aria-label={selectedLabel ?? allLabel ?? label}
            className={TRIGGER_CLASS}
            data-placeholder={value ? undefined : ""}
            disabled={disabled}
            id={triggerId}
            type="button"
          />
        }
      >
        <span className="flex-1 truncate text-left">{triggerLabel}</span>
        <ChevronDownIcon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="erp-mobile-options w-(--anchor-width) min-w-0 max-w-[calc(100vw-2rem)]"
      >
        <PopoverTitle className="sr-only">{label}</PopoverTitle>
        <div className="flex items-center gap-2">
          <Input
            aria-label={`Search ${label.toLowerCase()}`}
            autoComplete="off"
            className="flex-1"
            onChange={changeInput}
            onKeyDown={submit}
            spellCheck={false}
            value={input}
          />
          <Button className="max-md:min-h-12" onClick={runSearch} type="button" variant="outline">
            Search
          </Button>
        </div>
        {allLabel ? (
          <button
            aria-current={value === "" ? "true" : undefined}
            className="flex min-h-9 w-full items-center gap-2 whitespace-normal px-2 py-2 text-left text-xs hover:bg-muted focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring/50 max-md:min-h-11"
            onClick={chooseAll}
            type="button"
          >
            {allLabel}
          </button>
        ) : null}
        {rows.length > 0 ? (
          <ul aria-label={label} className="max-h-72 divide-y overflow-y-auto border">
            {rows.map((option) => (
              <li key={option.id}>
                <button
                  aria-current={option.id === value ? "true" : undefined}
                  className="flex min-h-9 w-full items-center justify-between gap-2 whitespace-normal px-2 py-2 text-left text-xs hover:bg-muted focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring/50 max-md:min-h-11"
                  data-option={option.id}
                  onClick={choose}
                  type="button"
                >
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="truncate">{option.label}</span>
                    {option.detail ? (
                      <span className="text-muted-foreground">{option.detail}</span>
                    ) : null}
                  </span>
                  {option.id === value ? (
                    <CheckIcon aria-hidden="true" className="size-4 shrink-0" />
                  ) : null}
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <Empty className="border">
            {options.isLoading ? (
              <Spinner
                aria-label={`Loading ${label.toLowerCase()}`}
                className="size-3 text-muted-foreground"
              />
            ) : (
              empty
            )}
          </Empty>
        )}
        {options.hasNextPage ? (
          <Button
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
