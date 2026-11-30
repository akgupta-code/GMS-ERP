"use client";

import { type MouseEvent, type UIEvent, useCallback, useMemo } from "react";
import { ReceivingBlockRow } from "@/components/forms/parts/receiving-block-row";
import { useMasterData } from "@/components/providers/master-data-provider";
import { useSessionUserId } from "@/components/providers/session-user-provider";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldGroup, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import { formatFactoryCode } from "@/lib/factory/factory-codes";
import type { FactoryDraft, FactoryRecords } from "@/lib/factory/factory-operations";
import { useReceivingBlockCandidates } from "@/queries/receipts/use-receiving-block-candidates";

/** How close to the list's end a scroll must come before the next page is asked for. */
const NEXT_PAGE_THRESHOLD_PX = 64;

interface SelectionCheckboxProps {
  checked: boolean;
  id: string;
  labelId: string;
  onChange: (id: string, checked: boolean) => void;
}

function SelectionCheckbox({ id, checked, labelId, onChange }: SelectionCheckboxProps) {
  const handleChange = useCallback((next: boolean) => onChange(id, next), [id, onChange]);
  return (
    <Checkbox
      aria-labelledby={labelId}
      checked={checked}
      id={`select-${id}`}
      onCheckedChange={handleChange}
    />
  );
}

/** One row of the picker: a paged candidate, or a block the receipt itself already holds. */
interface BlockOption {
  /** The block's position in its purchase, with `purchaseNumber` the list's order. */
  blockPosition: number;
  id: string;
  material: string;
  party: string;
  /** The purchase number both groups order by, `purchase_number desc`. */
  purchaseNumber: number;
}

/** `PUR-6` from the mapper's block record, so a held block shares the candidates' order. */
function purchaseNumberOf(block: FactoryRecords["blocks"][number]): number {
  const number = Number(block.operation?.purchaseId?.split("-")[1]);
  return Number.isSafeInteger(number) ? number : 0;
}

interface ReceivingBlockSelectionProps {
  draft: FactoryDraft;
  initialDraft?: FactoryDraft;
  onChange: (draft: FactoryDraft) => void;
  onValueChange: (key: string, value: string, label?: string) => void;
  records: FactoryRecords;
}

/**
 * The block picker for the chosen quarry: the unreceived blocks are read a page at a time and the
 * next page loads when the list is scrolled to the end. The receipt's own blocks travel in the
 * form's context and stay listed (checked) even when the quarry's candidates do not include them.
 */
export function ReceivingBlockSelection({
  draft,
  records,
  initialDraft,
  onChange,
  onValueChange,
}: ReceivingBlockSelectionProps) {
  const userId = useSessionUserId();
  const { data: master } = useMasterData();
  // The picker's read filters by quarry name; the draft stores its id.
  const quarryName = master.quarries.find((quarry) => quarry.id === draft.values.quarry)?.values
    .name;
  const options = useReceivingBlockCandidates(userId, quarryName ?? "");
  // A receipt keeps its own rows listed after an unchecked box, while the quarry is unchanged.
  const sameSource = initialDraft?.values.quarry === draft.values.quarry;
  const keptIds = useMemo(
    () => [
      ...new Set([...draft.selectedIds, ...(sameSource ? (initialDraft?.selectedIds ?? []) : [])]),
    ],
    [draft.selectedIds, initialDraft, sameSource]
  );
  const rows = useMemo(() => {
    const kept = new Set(keptIds);
    const held: BlockOption[] = records.blocks
      .filter((block) => kept.has(block.id))
      .map((block) => ({
        blockPosition: block.blockPosition ?? 0,
        id: block.id,
        material: block.material,
        party: block.party,
        purchaseNumber: purchaseNumberOf(block),
      }));
    const shown = new Set(held.map((row) => row.id));
    const candidates = options.rows
      .filter((option) => !shown.has(option.blockCode))
      .map((option) => ({
        blockPosition: option.blockPosition,
        id: option.blockCode,
        material: option.colour,
        party: option.quarry,
        purchaseNumber: option.purchaseNumber,
      }));
    // The old list's key (`selectableRecords` over the mapped block records): `purchase_number`
    // descending, then the block's position in its purchase, so a receipt's own block and an
    // unreceived block of the same purchase interleave as they did.
    return [...held, ...candidates].sort(
      (left, right) =>
        right.purchaseNumber - left.purchaseNumber || left.blockPosition - right.blockPosition
    );
  }, [keptIds, options.rows, records.blocks]);

  const handleScroll = useCallback(
    (event: UIEvent<HTMLDivElement>) => {
      if (!(options.hasNextPage && !options.isFetchingNextPage) || options.isPlaceholderData) {
        return;
      }
      const list = event.currentTarget;
      if (list.scrollHeight - list.scrollTop - list.clientHeight > NEXT_PAGE_THRESHOLD_PX) {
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
  const select = useCallback(
    (id: string, checked: boolean) => {
      const selectedIds = checked
        ? [...draft.selectedIds, id]
        : draft.selectedIds.filter((item) => item !== id);
      const lines = checked
        ? [...draft.lines, { id, values: { height: "", length: "", width: "" } }]
        : draft.lines.filter((line) => line.id !== id);
      onChange({ ...draft, lines, selectedIds });
    },
    [draft, onChange]
  );
  const toggleFromLabel = useCallback(
    (event: MouseEvent<HTMLLabelElement>) => {
      event.preventDefault();
      const id = event.currentTarget.dataset.recordId;
      if (id) {
        select(id, !draft.selectedIds.includes(id));
      }
    },
    [draft.selectedIds, select]
  );

  return (
    <FieldSet>
      <FieldLegend>{`Purchased block codes · ${draft.selectedIds.length} selected`}</FieldLegend>
      <FieldGroup
        className="max-h-64 gap-2 overflow-y-auto border bg-card p-4"
        onScroll={handleScroll}
      >
        {options.isLoading ? (
          <Spinner aria-label="Loading blocks" className="size-3 text-muted-foreground" />
        ) : (
          <>
            {rows.map((record) => (
              <Field className="erp-block-option" key={record.id} orientation="horizontal">
                <SelectionCheckbox
                  checked={draft.selectedIds.includes(record.id)}
                  id={record.id}
                  labelId={`block-option-${record.id}`}
                  onChange={select}
                />
                <FieldLabel
                  className="erp-block-option-label flex flex-1 flex-wrap justify-between gap-2"
                  data-record-id={record.id}
                  id={`block-option-${record.id}`}
                  onClick={toggleFromLabel}
                >
                  <span className="font-mono">{formatFactoryCode(record.id)}</span>
                  <span>{record.material}</span>
                  <span className="text-muted-foreground">{record.party}</span>
                </FieldLabel>
              </Field>
            ))}
            {rows.length === 0 ? (
              <p className="text-muted-foreground">
                No eligible records. Complete the previous stage first.
              </p>
            ) : null}
          </>
        )}
        {options.isFetchingNextPage ? (
          <div className="flex justify-center py-2">
            <Spinner aria-label="Loading blocks" className="size-3 text-muted-foreground" />
          </div>
        ) : null}
      </FieldGroup>
      <FieldGroup>
        {draft.lines
          .filter((line) => draft.selectedIds.includes(line.id))
          .map((line) => (
            <ReceivingBlockRow key={line.id} line={line} onChange={onValueChange} />
          ))}
      </FieldGroup>
    </FieldSet>
  );
}
