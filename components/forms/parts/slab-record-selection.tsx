"use client";

import { type ReactNode, useCallback } from "react";
import { type SlabPiecePickerProps, SlabSelection } from "@/components/forms/fields/slab-selection";
import { FieldLegend, FieldSet } from "@/components/ui/field";
import type { FactoryRecord } from "@/lib/factory/data";
import {
  type FactoryDraft,
  type FactoryRecords,
  selectableRecords,
  slabArea,
} from "@/lib/factory/factory-operations";
import { roundTo } from "@/utils/exact-decimal";

interface SlabRecordSelectionProps {
  /**
   * Remote mode: the chosen piece's eligible rows, for a caller that loads one piece at a
   * time. Omit to derive them from `records`, as before.
   */
  candidates?: FactoryRecord[];
  draft: FactoryDraft;
  initialDraft?: FactoryDraft;
  /** Remote mode: the chosen piece's rows are still arriving. */
  loading?: boolean;
  onChange: (draft: FactoryDraft) => void;
  /** Called with the piece the user picked, so the caller can load that piece. */
  onPieceChange?: (piece: string | null) => void;
  /** Remote mode: the chosen piece, owned by the caller's picker or its `pieces` options. */
  piece?: string | null;
  /** Remote mode: the piece options, when the caller does not render its own picker. */
  pieces?: { label: string; value: string }[];
  records: FactoryRecords;
  /** Remote mode: replaces the piece `Select` with the caller's paged picker. */
  renderPiecePicker?: (picker: SlabPiecePickerProps) => ReactNode;
  section: "processing" | "lots" | "sales";
  /**
   * Remote mode: the chosen piece's rows, every status included, for the grid and the summary.
   * Omit to take the rows from `records`, as before.
   */
  sourceSlabs?: FactoryRecord[];
}

export function SlabRecordSelection({
  candidates: remoteCandidates,
  section,
  draft,
  records,
  initialDraft,
  loading,
  onChange,
  onPieceChange,
  piece,
  pieces,
  renderPiecePicker,
  sourceSlabs: remoteSourceSlabs,
}: SlabRecordSelectionProps) {
  const sameSource =
    initialDraft?.values.stage === draft.values.stage &&
    initialDraft?.values.lot === draft.values.lot;
  const fixedScrappedIds =
    section === "processing" && sameSource ? (initialDraft?.scrappedIds ?? []) : [];
  const candidates =
    remoteCandidates ??
    selectableRecords(
      section,
      {
        ...draft,
        selectedIds: [
          ...new Set([
            ...draft.selectedIds,
            ...(sameSource ? (initialDraft?.selectedIds ?? []) : []),
            ...fixedScrappedIds,
          ]),
        ],
      },
      records
    );
  const areaSlabs = remoteSourceSlabs ?? records.slabs;
  const selectSlabs = useCallback(
    (selectedIds: string[]) => {
      const nextSelectedIds = [...new Set([...selectedIds, ...fixedScrappedIds])];
      let { lines } = draft;
      if (section === "sales") {
        const existingLines = new Map(lines.map((line) => [line.id, line]));
        const slabs = new Map(areaSlabs.map((slab) => [slab.id, slab]));
        lines = nextSelectedIds.map((id) => {
          const existing = existingLines.get(id);
          if (existing) {
            return existing;
          }
          const area = slabArea(slabs.get(id)?.operation?.values ?? {});
          const sqft = roundTo(area, 2).toFixed(2);
          return { id, values: { actual: sqft, billed: sqft } };
        });
      }
      onChange({
        ...draft,
        lines,
        selectedIds: nextSelectedIds,
        ...(section === "processing"
          ? { scrappedIds: draft.scrappedIds?.filter((id) => nextSelectedIds.includes(id)) }
          : {}),
      });
    },
    [areaSlabs, draft, fixedScrappedIds, onChange, section]
  );
  const lotIds = new Set(
    records.lots.find((lot) => lot.id === draft.values.lot)?.operation?.selectedIds ?? []
  );
  const candidateIds = new Set(candidates.map((candidate) => candidate.id));
  const sourceSlabs =
    remoteSourceSlabs ??
    (section === "sales"
      ? records.slabs.filter((slab) => lotIds.has(slab.id) || candidateIds.has(slab.id))
      : records.slabs);

  return (
    <FieldSet>
      <FieldLegend>
        {section === "processing" ? `Slabs ready for ${draft.values.stage}` : "Slabs"}
      </FieldLegend>
      <SlabSelection
        candidates={candidates}
        key={`${draft.values.stage}-${draft.values.lot}`}
        loading={loading}
        lockedIds={fixedScrappedIds}
        onChange={selectSlabs}
        onPieceChange={onPieceChange}
        piece={piece}
        pieces={pieces}
        renderPiecePicker={renderPiecePicker}
        selectedIds={draft.selectedIds}
        slabs={sourceSlabs}
      />
    </FieldSet>
  );
}
