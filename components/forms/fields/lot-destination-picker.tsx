"use client";

import { ChevronRightIcon, PlusIcon, SearchIcon } from "lucide-react";
import { type ChangeEvent, type MouseEvent, type UIEvent, useCallback, useId } from "react";
import { useSessionUserId } from "@/components/providers/session-user-provider";
import { Button } from "@/components/ui/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { Spinner } from "@/components/ui/spinner";
import { formatFactoryCode } from "@/lib/factory/factory-codes";
import { useLotDestinationOptions } from "@/queries/lots/use-lot-destination-options";
import type { LotDestinationOption } from "@/types/lot-form-context";

/** How close to the list's end a scroll must come before the next page is asked for. */
const NEXT_PAGE_THRESHOLD_PX = 64;

interface LotDestinationPickerProps {
  onCreateLot: () => void;
  /** The chosen lot's row, so the add-slabs write addresses the uuid it read. */
  onSelect: (lot: LotDestinationOption) => void;
}

/**
 * The organise dialog's destination list: the lots that may receive slabs, newest first, read a
 * page at a time as the user searches and scrolls. The rows and both empty states are the ones the
 * local list showed.
 */
export function LotDestinationPicker({ onCreateLot, onSelect }: LotDestinationPickerProps) {
  const id = useId();
  const userId = useSessionUserId();
  const picker = useLotDestinationOptions(userId, null);
  const changeSearch = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => picker.setSearch(event.target.value),
    [picker.setSearch]
  );
  const chooseLot = useCallback(
    (event: MouseEvent<HTMLElement>) => {
      const code = event.currentTarget.dataset.lot;
      const lot = picker.rows.find((option) => option.lotCode === code);
      if (lot) {
        onSelect(lot);
      }
    },
    [onSelect, picker.rows]
  );
  const handleScroll = useCallback(
    (event: UIEvent<HTMLUListElement>) => {
      if (!(picker.hasNextPage && !picker.isFetchingNextPage) || picker.isPlaceholderData) {
        return;
      }
      const list = event.currentTarget;
      const remaining = list.scrollHeight - list.scrollTop - list.clientHeight;
      if (remaining > NEXT_PAGE_THRESHOLD_PX) {
        return;
      }
      picker.fetchNextPage().catch(() => undefined);
    },
    [picker.fetchNextPage, picker.hasNextPage, picker.isFetchingNextPage, picker.isPlaceholderData]
  );
  const searched = picker.search.trim().length > 0;
  let empty: React.ReactNode;
  if (searched) {
    empty = (
      <EmptyHeader>
        <EmptyTitle>No matching lots</EmptyTitle>
        <EmptyDescription>Try another lot name or reference.</EmptyDescription>
      </EmptyHeader>
    );
  } else {
    empty = (
      <EmptyHeader>
        <EmptyTitle>No available lots</EmptyTitle>
        <EmptyDescription>
          Create a new lot, or release an existing lot&apos;s booking before adding slabs.
        </EmptyDescription>
      </EmptyHeader>
    );
  }

  return (
    <FieldGroup className="gap-4">
      <Button
        className="w-full justify-start"
        onClick={onCreateLot}
        type="button"
        variant="outline"
      >
        <PlusIcon data-icon="inline-start" />
        Create new lot
      </Button>
      <Field>
        <FieldLabel htmlFor={id}>Add to an existing lot</FieldLabel>
        <InputGroup>
          <InputGroupInput
            autoComplete="off"
            id={id}
            onChange={changeSearch}
            placeholder="Search lot name or reference…"
            value={picker.search}
          />
          <InputGroupAddon>
            <SearchIcon />
          </InputGroupAddon>
        </InputGroup>
      </Field>
      {picker.rows.length > 0 ? (
        <ul
          aria-label="Destination lots"
          className="max-h-72 divide-y overflow-y-auto border"
          onScroll={handleScroll}
        >
          {picker.rows.map((lot) => (
            <li key={lot.lotCode}>
              <Button
                className="h-auto min-h-16 w-full justify-between gap-4 whitespace-normal px-3 py-3 text-left focus-visible:ring-inset"
                data-lot={lot.lotCode}
                onClick={chooseLot}
                type="button"
                variant="ghost"
              >
                <span className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="wrap-break-word font-semibold">
                    {lot.name.trim() || formatFactoryCode(lot.lotCode)}
                  </span>
                  <span className="wrap-break-word font-normal text-muted-foreground">
                    {formatFactoryCode(lot.lotCode)}
                  </span>
                </span>
                <ChevronRightIcon aria-hidden="true" data-icon="inline-end" />
              </Button>
            </li>
          ))}
          {picker.isFetchingNextPage ? (
            <li className="flex justify-center py-2">
              <Spinner aria-label="Loading lots" className="size-3 text-muted-foreground" />
            </li>
          ) : null}
        </ul>
      ) : (
        <Empty className="border">
          {picker.isLoading ? (
            <Spinner aria-label="Loading lots" className="size-3 text-muted-foreground" />
          ) : (
            empty
          )}
        </Empty>
      )}
    </FieldGroup>
  );
}
