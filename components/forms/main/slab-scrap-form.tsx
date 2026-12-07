"use client";

import { type ChangeEvent, type FormEvent, useCallback, useEffect, useState } from "react";
import { SlabSelection } from "@/components/forms/fields/slab-selection";
import { useSessionUserId } from "@/components/providers/session-user-provider";
import { DataAreaError } from "@/components/shared/data-area-error";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldGroup, FieldLabel, FieldSet } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import { SCRAP_REASON_MAX_LENGTH } from "@/constants/slab-scrap";
import type { FactoryRecord } from "@/lib/factory/data";
import { formatFactoryCode } from "@/lib/factory/factory-codes";
import { decimal } from "@/lib/factory/factory-operations";
import { slabAreaSqFt } from "@/lib/factory/slab-dimensions";
import { canScrapSlab } from "@/lib/factory/slab-scrap";
import { slabScrapInputSchema } from "@/lib/validations/slab-scrap";
import { useSlabScrapPieceSlabs } from "@/queries/scrap/use-slab-scrap-piece-slabs";
import { useSlabScrapPieces } from "@/queries/scrap/use-slab-scrap-pieces";
import type { SlabScrapInput } from "@/types/slab-scrap";
import { errorMessage } from "@/utils/error-message";
import { pluralize } from "@/utils/pluralize";

interface SlabScrapFormProps {
  onCancel: () => void;
  onSave: (input: SlabScrapInput) => Promise<void> | void;
  /** True while the stage counts are on the way; Save stays disabled until they land. */
  savePending?: boolean;
}

export function SlabScrapForm({ onCancel, onSave, savePending = false }: SlabScrapFormProps) {
  const userId = useSessionUserId();
  const piecesQuery = useSlabScrapPieces(userId);
  const pieceCodes = piecesQuery.data;
  const pieces = (pieceCodes ?? []).map((code) => ({
    label: formatFactoryCode(code),
    value: code,
  }));
  // The candidates are every live slab, so the dialog loads one piece at a time: the piece list
  // comes first and a piece's slabs arrive when the picker shows it.
  const [selectedPiece, setSelectedPiece] = useState<string | null>(null);
  const piece = selectedPiece ?? pieces[0]?.value ?? null;
  const slabsQuery = useSlabScrapPieceSlabs(userId, piece);
  const { data: response, error: slabsError, refetch: refetchSlabs } = slabsQuery;
  const { error: piecesError, refetch: refetchPieces } = piecesQuery;
  const retry = useCallback(async () => {
    await Promise.all([refetchPieces(), refetchSlabs()]);
  }, [refetchPieces, refetchSlabs]);
  const [rowsByPiece, setRowsByPiece] = useState<Record<string, FactoryRecord[]>>({});
  useEffect(() => {
    if (!response) return;
    setRowsByPiece((current) =>
      current[response.piece] === response.slabs
        ? current
        : { ...current, [response.piece]: response.slabs }
    );
  }, [response]);
  const fetched = response?.piece === piece ? response.slabs : undefined;
  const cached = piece === null ? undefined : rowsByPiece[piece];
  const pieceRows = fetched ?? cached;
  const loading = piece === null ? pieceCodes === undefined : pieceRows === undefined;
  // Earlier pieces stay in the summary while the picker shows another one.
  const loadedRows = pieceRows ?? [];
  const knownRows = [
    ...Object.entries(rowsByPiece)
      .filter(([code]) => code !== piece)
      .flatMap(([, rows]) => rows),
    ...loadedRows,
  ];
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const candidates = loadedRows.filter(canScrapSlab);
  const selected = new Set(selectedIds);
  const area = knownRows
    .filter((slab) => selected.has(slab.id) && canScrapSlab(slab))
    .reduce((sum, slab) => sum + slabAreaSqFt(slab.operation?.values ?? {}), 0);
  const changeReason = useCallback(
    (event: ChangeEvent<HTMLTextAreaElement>) => setReason(event.target.value),
    []
  );
  const submit = useCallback(
    async (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      if (savePending) return;
      const parsed = slabScrapInputSchema.safeParse({ reason, selectedIds });
      if (!parsed.success) {
        setError(parsed.error.issues[0]?.message ?? "Check the selected slabs and reason.");
        return;
      }
      try {
        await onSave(parsed.data);
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : "Could not record scrap.");
      }
    },
    [onSave, reason, savePending, selectedIds]
  );
  const loadError = piecesError ?? slabsError;
  if (loadError) {
    return (
      <DataAreaError
        message={errorMessage(loadError, "The scrap candidates could not be loaded.")}
        onRetry={retry}
      />
    );
  }
  return (
    <form className="flex min-h-0 flex-col gap-5" onSubmit={submit}>
      <FieldGroup>
        <FieldSet aria-label="Slabs to scrap">
          <SlabSelection
            candidates={candidates}
            loading={loading}
            onChange={setSelectedIds}
            onPieceChange={setSelectedPiece}
            pieces={pieces}
            selectedIds={selectedIds}
            slabs={knownRows}
          />
        </FieldSet>
        <Field>
          <FieldLabel htmlFor="slab-scrap-reason">Scrap reason</FieldLabel>
          <Textarea
            id="slab-scrap-reason"
            maxLength={SCRAP_REASON_MAX_LENGTH}
            onChange={changeReason}
            required
            value={reason}
          />
        </Field>
        <p aria-live="polite" className="font-medium tabular-nums">
          {pluralize(selectedIds.length, "slab")} · {decimal(area)} sq. ft.
        </p>
        {error !== null && <FieldError role="alert">{error}</FieldError>}
      </FieldGroup>
      <div className="erp-modal-form-actions flex justify-end gap-2">
        <Button onClick={onCancel} type="button" variant="outline">
          Cancel
        </Button>
        <Button
          disabled={selectedIds.length === 0 || savePending}
          type="submit"
          variant="destructive"
        >
          Scrap{" "}
          {selectedIds.length === 0 ? "selected slabs" : pluralize(selectedIds.length, "slab")}
        </Button>
      </div>
    </form>
  );
}
