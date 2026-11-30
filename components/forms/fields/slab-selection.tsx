"use client";

import { CheckIcon, XIcon } from "lucide-react";
import {
  type ChangeEvent,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
  useCallback,
  useId,
  useState,
} from "react";
import { Button } from "@/components/ui/button";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import type { FactoryRecord } from "@/lib/factory/data";
import { formatFactoryCode } from "@/lib/factory/factory-codes";
import { slabDimensionText } from "@/lib/factory/slab-dimensions";
import {
  addSlabSelection,
  formatSlabSerials,
  getSlabPieceCode,
  getSlabPieceOptions,
  getSlabSelectionPreview,
  getSlabSerial,
} from "@/lib/factory/slab-quick-selection";
import { pluralize } from "@/utils/pluralize";

function PieceSlabGrid({
  slabs,
  eligibleIds,
  lockedIds,
  selectedIds,
  onChange,
}: {
  slabs: FactoryRecord[];
  eligibleIds: Set<string>;
  lockedIds: Set<string>;
  selectedIds: string[];
  onChange: (ids: string[]) => void;
}) {
  const pieceIds = new Set(slabs.map((slab) => slab.id));
  const change = useCallback(
    (ids: string[]) =>
      onChange([
        ...selectedIds.filter((id) => !pieceIds.has(id)),
        ...ids.filter((id) => eligibleIds.has(id)),
      ]),
    [eligibleIds, onChange, pieceIds, selectedIds]
  );
  return (
    <FieldSet>
      <FieldLegend className="sr-only">Individual slabs</FieldLegend>
      <ToggleGroup
        aria-label="Slab serial numbers"
        className="grid max-h-64 w-full grid-cols-[repeat(auto-fit,minmax(min(100%,3.5rem),1fr))] content-start gap-2 overflow-y-auto p-1 md:grid-cols-[repeat(auto-fill,3.5rem)]"
        multiple
        onValueChange={change}
        value={selectedIds.filter((id) => pieceIds.has(id))}
        variant="outline"
      >
        {slabs.map((slab) => {
          const isScrapped = slab.status === "Scrapped";
          const isLocked = lockedIds.has(slab.id);
          const isUnavailable = !eligibleIds.has(slab.id);
          let stateLabel = "";
          if (isScrapped) {
            stateLabel = isLocked ? "Scrapped · saved in history" : "Scrapped";
          } else if (isUnavailable) {
            stateLabel = "Unavailable";
          }
          return (
            <ToggleGroupItem
              aria-label={`${formatFactoryCode(slab.id)} · ${slab.material} · ${slabDimensionText(slab.operation?.values ?? {})}${stateLabel ? ` · ${stateLabel}` : ""}`}
              className="h-8 w-full min-w-0 shrink-0 justify-between gap-1 px-1.5 tabular-nums md:w-14 md:min-w-14"
              disabled={isUnavailable || isLocked}
              key={slab.id}
              title={`${formatFactoryCode(slab.id)} · ${slab.operation?.values.stage || slab.status} · ${slab.status}`}
              type="button"
              value={slab.id}
            >
              {getSlabSerial(slab.id) ?? formatFactoryCode(slab.id)}
              <span aria-hidden="true" className="flex size-4 shrink-0 items-center justify-center">
                {isScrapped ? <XIcon className="text-destructive" /> : null}
                {!isScrapped && selectedIds.includes(slab.id) ? <CheckIcon /> : null}
              </span>
            </ToggleGroupItem>
          );
        })}
      </ToggleGroup>
    </FieldSet>
  );
}

function getSlabSerialGroups(ids: string[]): string[][] {
  const sortedIds = ids.toSorted(
    (left, right) => (getSlabSerial(left) ?? 0) - (getSlabSerial(right) ?? 0)
  );
  const groups: string[][] = [];
  for (const id of sortedIds) {
    const serial = getSlabSerial(id);
    const current = groups.at(-1);
    const previousSerial = current ? getSlabSerial(current.at(-1) ?? "") : null;
    if (current && serial !== null && previousSerial !== null && serial === previousSerial + 1) {
      current.push(id);
    } else {
      groups.push([id]);
    }
  }
  return groups;
}

function SlabSelectionSummary({
  slabs,
  selectedIds,
  lockedIds,
  onChange,
}: {
  slabs: FactoryRecord[];
  selectedIds: string[];
  lockedIds: Set<string>;
  onChange: (ids: string[]) => void;
}) {
  const selected = new Set(selectedIds.filter((id) => !lockedIds.has(id)));
  const selectedSlabs = slabs.filter((slab) => selected.has(slab.id));
  const groups = getSlabPieceOptions(selectedSlabs).flatMap(({ value: piece }) =>
    getSlabSerialGroups(
      selectedSlabs.filter((slab) => getSlabPieceCode(slab) === piece).map((slab) => slab.id)
    ).map((ids) => ({ ids, piece }))
  );
  const clear = useCallback(() => onChange([]), [onChange]);
  const removeRange = useCallback(
    (event: MouseEvent<HTMLButtonElement>) => {
      const ids = event.currentTarget.dataset.slabIds?.split(",") ?? [];
      const removed = new Set(ids);
      onChange(selectedIds.filter((id) => !removed.has(id)));
    },
    [onChange, selectedIds]
  );
  if (selectedSlabs.length === 0) {
    return null;
  }
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <p aria-hidden="true" className="text-muted-foreground text-xs tabular-nums">
          {selectedSlabs.length} selected
        </p>
        {groups.length > 1 && (
          <Button onClick={clear} size="xs" type="button" variant="ghost">
            {lockedIds.size > 0 ? "Clear selected" : "Clear all"}
          </Button>
        )}
      </div>
      {groups.map(({ ids, piece }) => {
        const pieceLabel = formatFactoryCode(piece);
        const serialLabel = formatSlabSerials(ids);
        return (
          <div className="flex items-center justify-between gap-2 border px-3 py-1" key={ids[0]}>
            <p className="wrap-break-word flex min-w-0 items-center gap-1.5 text-xs">
              <span className="font-mono">{pieceLabel}</span>
              <span className="text-muted-foreground"> · {serialLabel}</span>
            </p>
            <Button
              aria-label={`Remove slabs ${serialLabel} from ${pieceLabel}`}
              data-slab-ids={ids.join(",")}
              onClick={removeRange}
              size="icon-sm"
              type="button"
              variant="ghost"
            >
              <XIcon />
            </Button>
          </div>
        );
      })}
    </div>
  );
}

function formatSlabRangePreview(
  selection: ReturnType<typeof getSlabSelectionPreview>,
  additionCount: number
): string {
  const parts = [
    additionCount === 0 && selection.ids.length > 0
      ? "Already selected"
      : `${pluralize(additionCount, "slab")} to add`,
  ];
  if (selection.unavailableIds.length > 0) {
    parts.push(`${selection.unavailableIds.length} unavailable`);
  }
  if (selection.missing > 0) {
    parts.push(`${selection.missing} not found`);
  }
  return parts.join(" · ");
}

/**
 * The piece the picker shows: the chosen one while it is still offered, the first supplied or
 * single option otherwise, and nothing when the options do not hold the choice.
 */
function activePieceFor(
  options: { value: string }[],
  piece: string | null,
  supplied: boolean,
  single: boolean
): string | null {
  if (single) return options[0]?.value ?? null;
  if (options.some((option) => option.value === piece)) return piece;
  return supplied && piece === null ? (options[0]?.value ?? null) : null;
}

/** What a caller-rendered piece picker receives: the chosen piece and how to change it. */
export interface SlabPiecePickerProps {
  /** The id the `Piece` label points at. */
  id: string;
  /** The chosen piece's rows are still arriving. */
  loading: boolean;
  onChange: (piece: string | null) => void;
  value: string | null;
}

/**
 * The piece control: the caller's picker when it supplies one, the option `Select` otherwise.
 * The label and the field stay here either way.
 */
function PiecePicker({
  id,
  loading,
  onChange,
  options,
  renderPiecePicker,
  value,
}: {
  id: string;
  loading: boolean;
  onChange: (piece: string | null) => void;
  options: { label: string; value: string }[];
  renderPiecePicker?: (picker: SlabPiecePickerProps) => ReactNode;
  value: string | null;
}) {
  return (
    <Field data-disabled={options.length === 0 && !renderPiecePicker}>
      <FieldLabel htmlFor={id}>Piece</FieldLabel>
      {renderPiecePicker ? (
        renderPiecePicker({ id, loading, onChange, value })
      ) : (
        <Select
          disabled={options.length === 0}
          items={options}
          onValueChange={onChange}
          value={value}
        >
          <SelectTrigger className="w-full" id={id}>
            <SelectValue placeholder="Choose dressed piece…" />
          </SelectTrigger>
          <SelectContent alignItemWithTrigger={false} className="erp-mobile-options">
            <SelectGroup>
              {options.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      )}
    </Field>
  );
}

export function SlabSelection({
  candidates,
  slabs,
  selectedIds,
  onChange,
  hidePieceSelectorWhenSingle = false,
  lockedIds = [],
  loading = false,
  onPieceChange,
  piece,
  pieces,
  renderPiecePicker,
}: {
  candidates: FactoryRecord[];
  slabs: FactoryRecord[];
  selectedIds: string[];
  onChange: (ids: string[]) => void;
  hidePieceSelectorWhenSingle?: boolean;
  lockedIds?: string[];
  /** The chosen piece's rows are still arriving; the picker waits for them. */
  loading?: boolean;
  /** Called with the piece the user picked, so the caller can load that piece. */
  onPieceChange?: (piece: string | null) => void;
  /**
   * The chosen piece when `renderPiecePicker` owns the picker, so a caller that loads one page
   * at a time (and starts from a saved draft) controls it. Omit to let the picker keep the
   * choice itself.
   */
  piece?: string | null;
  /**
   * The piece options, for a caller that loads one piece's rows at a time instead of holding
   * every candidate. The first option is offered until the user picks another.
   */
  pieces?: { label: string; value: string }[];
  /**
   * Replaces the piece `Select` with the caller's own picker, such as a paged combobox. The
   * caller keeps the value in `piece` and reads `onChange`; the label and layout stay here.
   */
  renderPiecePicker?: (picker: SlabPiecePickerProps) => ReactNode;
}) {
  const id = useId();
  const options = pieces ?? getSlabPieceOptions(candidates);
  const [pickedPiece, setPickedPiece] = useState<string | null>(() => {
    const selectedSlab = candidates.find((slab) => selectedIds.includes(slab.id));
    return selectedSlab ? getSlabPieceCode(selectedSlab) : (options[0]?.value ?? null);
  });
  const [serials, setSerials] = useState("");
  const [individualOpen, setIndividualOpen] = useState(false);
  const hasSinglePiece = !renderPiecePicker && hidePieceSelectorWhenSingle && options.length === 1;
  const activePiece = renderPiecePicker
    ? (piece ?? pickedPiece)
    : activePieceFor(options, pickedPiece, pieces !== undefined, hasSinglePiece);
  const pieceSlabs = slabs
    .filter((slab) => getSlabPieceCode(slab) === activePiece)
    .toSorted((a, b) => (getSlabSerial(a.id) ?? 0) - (getSlabSerial(b.id) ?? 0));
  const eligibleIds = new Set(candidates.map((slab) => slab.id));
  const lockedIdSet = new Set(lockedIds);
  const pieceEligibleIds = pieceSlabs
    .filter((slab) => eligibleIds.has(slab.id))
    .map((slab) => slab.id);
  const selection = getSlabSelectionPreview(candidates, slabs, activePiece, serials);
  const additions = selection.ids.filter((slabId) => !selectedIds.includes(slabId));
  const hasError = selection.error !== null;
  const canAdd =
    Boolean(activePiece) && serials.trim().length > 0 && !hasError && additions.length > 0;
  const handleSerials = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => setSerials(event.target.value),
    []
  );
  const choosePiece = useCallback(
    (value: string | null) => {
      setPickedPiece(value);
      setSerials("");
      setIndividualOpen(false);
      onPieceChange?.(value);
    },
    [onPieceChange]
  );
  const addSelection = useCallback(() => {
    if (canAdd) {
      onChange(addSlabSelection(selectedIds, selection.ids));
      setSerials("");
    }
  }, [canAdd, onChange, selectedIds, selection.ids]);
  const handleSerialKey = useCallback(
    (event: KeyboardEvent<HTMLInputElement>) => {
      if (event.key === "Enter") {
        event.preventDefault();
        addSelection();
      }
    },
    [addSelection]
  );
  const addPiece = useCallback(() => {
    onChange(addSlabSelection(selectedIds, pieceEligibleIds));
    setSerials("");
  }, [onChange, pieceEligibleIds, selectedIds]);
  const toggleIndividual = useCallback(() => setIndividualOpen((open) => !open), []);
  const selectedInPiece = pieceEligibleIds.filter((slabId) => selectedIds.includes(slabId)).length;
  const rangeHint = serials.trim() ? formatSlabRangePreview(selection, additions.length) : "";
  const hint = candidates.length === 0 ? "No eligible slabs for this source or stage." : rangeHint;
  const rangeDescriptionId = hint.length > 0 ? `${id}-range-preview` : undefined;

  return (
    <FieldGroup className="gap-3">
      <div className={hasSinglePiece ? "grid gap-3" : "grid gap-x-5 gap-y-3 sm:grid-cols-2"}>
        {!hasSinglePiece && (
          <PiecePicker
            id={`${id}-piece`}
            loading={loading}
            onChange={choosePiece}
            options={options}
            renderPiecePicker={renderPiecePicker}
            value={activePiece}
          />
        )}
        <div className="flex min-w-0 items-end gap-3">
          <Field className="min-w-0" data-disabled={!activePiece} data-invalid={hasError}>
            <FieldLabel htmlFor={`${id}-serials`}>Range</FieldLabel>
            <Input
              aria-describedby={hasError ? `${id}-serial-error` : rangeDescriptionId}
              aria-invalid={hasError}
              autoComplete="off"
              disabled={!activePiece || loading}
              id={`${id}-serials`}
              maxLength={500}
              onChange={handleSerials}
              onKeyDown={handleSerialKey}
              placeholder="1-40"
              value={serials}
            />
          </Field>
          <Button disabled={!canAdd || loading} onClick={addSelection} type="button">
            Add
          </Button>
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <div className="min-w-0 flex-1">
          {hasError ? (
            <FieldError id={`${id}-serial-error`} role="alert">
              {selection.error}
            </FieldError>
          ) : (
            !loading &&
            hint.length > 0 && (
              <FieldDescription
                aria-atomic="true"
                aria-live="polite"
                id={`${id}-range-preview`}
                role="status"
              >
                {hint}
              </FieldDescription>
            )
          )}
        </div>
        {Boolean(activePiece) && !loading && (
          <div className="flex shrink-0 items-center gap-1">
            <Button
              aria-label={`Select all eligible slabs from ${formatFactoryCode(activePiece ?? "")}`}
              disabled={
                pieceEligibleIds.length === 0 || selectedInPiece === pieceEligibleIds.length
              }
              onClick={addPiece}
              size="xs"
              type="button"
              variant="ghost"
            >
              All slabs
            </Button>
            <Button
              aria-controls={`${id}-individual`}
              aria-expanded={individualOpen}
              onClick={toggleIndividual}
              size="xs"
              type="button"
              variant="ghost"
            >
              {individualOpen ? "Hide individual slabs" : "Choose individually"}
            </Button>
          </div>
        )}
      </div>
      <div hidden={!individualOpen} id={`${id}-individual`}>
        {individualOpen && pieceSlabs.length > 0 && (
          <PieceSlabGrid
            eligibleIds={eligibleIds}
            lockedIds={lockedIdSet}
            onChange={onChange}
            selectedIds={selectedIds}
            slabs={pieceSlabs}
          />
        )}
      </div>
      <span aria-atomic="true" aria-live="polite" className="sr-only" role="status">
        {pluralize(selectedIds.length, "slab")} selected.
      </span>
      <SlabSelectionSummary
        lockedIds={lockedIdSet}
        onChange={onChange}
        selectedIds={selectedIds}
        slabs={slabs}
      />
    </FieldGroup>
  );
}
