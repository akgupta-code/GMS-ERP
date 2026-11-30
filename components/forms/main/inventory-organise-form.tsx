"use client";

import { ArrowLeftIcon } from "lucide-react";
import { type FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { LotDestinationPicker } from "@/components/forms/fields/lot-destination-picker";
import { LotPieceSelect } from "@/components/forms/fields/lot-piece-select";
import { type SlabPiecePickerProps, SlabSelection } from "@/components/forms/fields/slab-selection";
import { useSessionUserId } from "@/components/providers/session-user-provider";
import { Button } from "@/components/ui/button";
import { FieldError, FieldGroup, FieldSet } from "@/components/ui/field";
import { Separator } from "@/components/ui/separator";
import { formatFactoryCode } from "@/lib/factory/factory-codes";
import { decimal, slabArea } from "@/lib/factory/factory-operations";
import { mergeLotRecords } from "@/lib/factory/form-context";
import { getUnallocatedPolishedSlabs } from "@/lib/factory/lot-stock";
import {
  type LotAllocationInput,
  lotAllocationInputSchema,
} from "@/lib/validations/lot-allocation";
import { useLotPieceCandidates } from "@/queries/lots/use-lot-piece-candidates";
import { useLotPieceSlabs } from "@/queries/lots/use-lot-piece-slabs";
import type { FactoryWriteTarget } from "@/types/factory-edit-record";
import type { LotDestinationOption, LotPieceSlabsRead } from "@/types/lot-form-context";
import { pluralize } from "@/utils/pluralize";

interface InventoryOrganiseFormProps {
  blockCode: string;
  onCancel: () => void;
  onCreateLot: (selectedIds: string[]) => void;
  onSave: (input: LotAllocationInput, target?: FactoryWriteTarget) => void | Promise<void>;
}

/** The additive write target one picked destination row supplies. */
function destinationTarget(destination: LotDestinationOption): FactoryWriteTarget {
  return { expectedVersion: destination.version, recordId: destination.lotId };
}

/**
 * The organise dialog: the destination lots and the chosen block's candidate pieces are read a
 * page at a time. The chosen block's pieces come first, as the local candidate list put them, and
 * the piece's rows load when the user picks it, so the individual grid keeps its unavailable
 * marks and the area follows the same `slabArea` dimensions.
 */
export function InventoryOrganiseForm({
  blockCode,
  onCancel,
  onCreateLot,
  onSave,
}: InventoryOrganiseFormProps) {
  const userId = useSessionUserId();
  const [destination, setDestination] = useState<LotDestinationOption | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [picked, setPicked] = useState<string | null>(null);
  // Earlier pieces stay loaded while the picker shows another one, so the area keeps them.
  const [rowsByPiece, setRowsByPiece] = useState<Record<string, LotPieceSlabsRead>>({});
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const destinationHeading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (destination !== null) destinationHeading.current?.focus();
  }, [destination]);
  const picker = useLotPieceCandidates(userId, blockCode, destination !== null);
  // Only the user's choice opens the picker; a chosen destination does not select a piece.
  const piece = picked;
  const pieceCarried = piece !== null && rowsByPiece[piece] !== undefined;
  const pieceRead = useLotPieceSlabs(userId, pieceCarried ? null : piece);
  useEffect(() => {
    const read = pieceRead.data;
    if (!read) {
      return;
    }
    setRowsByPiece((current) =>
      current[read.piece] === read ? current : { ...current, [read.piece]: read }
    );
  }, [pieceRead.data]);
  const records = useMemo(
    () => mergeLotRecords(...Object.values(rowsByPiece).map((read) => read.records)),
    [rowsByPiece]
  );
  const candidates = useMemo(() => getUnallocatedPolishedSlabs(records), [records]);
  // The picker's spinner belongs to a page or a chosen piece's rows, not to the choice itself.
  const rowsLoading = picker.isLoading || (piece !== null && !pieceCarried);
  // Nothing chosen yet: the empty hint belongs to a block with no eligible slabs, not to one the
  // user has not chosen from, so the slab section waits while the picker reports pieces.
  const waitingForPiece = piece === null && picker.total !== 0;
  const loading = rowsLoading || waitingForPiece;
  const selected = new Set(selectedIds);
  const area = candidates.reduce(
    (sum, slab) => sum + (selected.has(slab.id) ? slabArea(slab.operation?.values ?? {}) : 0),
    0
  );
  const changeDestination = useCallback((lot: LotDestinationOption) => {
    setDestination(lot);
    setError(null);
  }, []);
  const back = useCallback(() => {
    setDestination(null);
    setError(null);
  }, []);
  const changeSlabs = useCallback((ids: string[]) => {
    setSelectedIds(ids);
    setError(null);
  }, []);
  const changePiece = useCallback((value: string | null) => setPicked(value), []);
  const renderPiecePicker = useCallback(
    ({ id, onChange, value }: SlabPiecePickerProps) => (
      <LotPieceSelect
        emptyText="No eligible slabs for this source or stage."
        fetcher={picker.fetcher}
        id={id}
        loading={rowsLoading}
        onChange={onChange}
        queryKey={picker.queryKey}
        total={picker.total}
        value={value}
      />
    ),
    [picker.fetcher, picker.queryKey, picker.total, rowsLoading]
  );
  const createLot = useCallback(() => onCreateLot(selectedIds), [onCreateLot, selectedIds]);
  const submit = useCallback(
    async (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      const parsed = lotAllocationInputSchema.safeParse({
        destinationLotId: destination?.lotCode ?? null,
        selectedIds,
      });
      if (!parsed.success) {
        setError(parsed.error.issues[0]?.message ?? "Choose a lot and at least one slab.");
        return;
      }
      setSubmitting(true);
      try {
        await onSave(
          parsed.data,
          destination === null ? undefined : destinationTarget(destination)
        );
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : "Could not add slabs. Try again.");
      } finally {
        setSubmitting(false);
      }
    },
    [destination, onSave, selectedIds]
  );

  if (!destination) {
    return <LotDestinationPicker onCreateLot={createLot} onSelect={changeDestination} />;
  }

  return (
    <form className="flex min-h-0 flex-col gap-5" onSubmit={submit}>
      <FieldGroup className="gap-5">
        <div className="flex items-start gap-3">
          <Button
            aria-label="Change lot"
            onClick={back}
            size="icon-sm"
            type="button"
            variant="ghost"
          >
            <ArrowLeftIcon aria-hidden="true" />
          </Button>
          <div className="flex min-w-0 flex-col gap-1">
            <h3 className="wrap-break-word font-semibold" ref={destinationHeading} tabIndex={-1}>
              {destination.name.trim() || formatFactoryCode(destination.lotCode)}
            </h3>
            <p className="wrap-break-word text-muted-foreground">
              {formatFactoryCode(destination.lotCode)}
            </p>
          </div>
        </div>
        <Separator />
        <FieldSet aria-label="Slab selection">
          <SlabSelection
            candidates={candidates}
            loading={loading}
            onChange={changeSlabs}
            onPieceChange={changePiece}
            piece={piece}
            renderPiecePicker={renderPiecePicker}
            selectedIds={selectedIds}
            slabs={records.slabs}
          />
        </FieldSet>
        <p aria-live="polite" className="tabular-nums">
          Adding {pluralize(selectedIds.length, "slab")} · {decimal(area)} sq. ft. to{" "}
          {formatFactoryCode(destination.lotCode)}
        </p>
        {error !== null && <FieldError role="alert">{error}</FieldError>}
      </FieldGroup>
      <div className="erp-modal-form-actions flex flex-wrap justify-end gap-2">
        <Button onClick={onCancel} type="button" variant="outline">
          Cancel
        </Button>
        <Button disabled={selectedIds.length === 0 || submitting} type="submit">
          Add {pluralize(selectedIds.length, "slab")}
        </Button>
      </div>
    </form>
  );
}
