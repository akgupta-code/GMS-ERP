"use client";

import { AsyncOptionCombobox } from "@/components/forms/fields/async-option-combobox";
import type { SlabPiecePickerProps } from "@/components/forms/fields/slab-selection";
import { Spinner } from "@/components/ui/spinner";
import type { PagedOptionFetcher } from "@/hooks/use-paged-option-search";
import { formatFactoryCode } from "@/lib/factory/factory-codes";
import type { LotPieceCandidate } from "@/types/lot-form-context";

/** The option's label is the piece code users already see, `#QAT13-40-26/1`. */
const optionLabel = (option: LotPieceCandidate) => formatFactoryCode(option.pieceCode);
const optionValue = (option: LotPieceCandidate) => option.pieceCode;

interface LotPieceSelectProps extends SlabPiecePickerProps {
  /** What an empty candidate page reads; the caller passes the copy the form already showed. */
  emptyText: string;
  fetcher: PagedOptionFetcher<LotPieceCandidate>;
  queryKey: (search: string) => readonly unknown[];
  /** The search's match count, so a form with no candidate piece disables the picker. */
  total: number | undefined;
}

/**
 * The lot forms' piece picker: the candidate pieces read a page at a time as they are searched and
 * scrolled, with the same labels and order the `Select` offered. The chosen piece's rows arriving
 * is shown by a spinner only.
 */
export function LotPieceSelect({
  emptyText,
  fetcher,
  id,
  loading,
  onChange,
  queryKey,
  total,
  value,
}: LotPieceSelectProps) {
  return (
    <div className="flex w-full min-w-0 items-center gap-2">
      <AsyncOptionCombobox
        aria-label="Piece"
        disabled={total === 0}
        emptyText={emptyText}
        fetcher={fetcher}
        getOptionLabel={optionLabel}
        getOptionValue={optionValue}
        id={id}
        onChange={onChange}
        placeholder="Choose dressed piece…"
        queryKey={queryKey}
        renderOption={optionLabel}
        selected={
          value === null
            ? []
            : [{ blockCode: "", candidateSlabs: 0, pieceCode: value, sawingNumber: 0 }]
        }
        value={value}
      />
      {loading ? (
        <Spinner aria-label="Loading slabs" className="size-3 shrink-0 text-muted-foreground" />
      ) : null}
    </div>
  );
}
