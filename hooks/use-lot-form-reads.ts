"use client";

import { useMemo } from "react";
import type { FactoryRecords } from "@/lib/factory/factory-operations";
import { getSlabPieceCode } from "@/lib/factory/slab-quick-selection";
import { useFormDrafts } from "@/lib/stores/form-drafts";
import type { FormDraftEntry } from "@/lib/validations/form-drafts";
import { useLotFormContext } from "@/queries/lots/use-lot-form-context";
import { useLotSeedSlabs } from "@/queries/lots/use-lot-piece-slabs";
import type { MembershipRole } from "@/types/membership";
import { resumedFormDraft } from "@/utils/form-drafts";

const SLAB_CODE_PATTERN = /^(.+)-S\d+$/;

/** The piece a slab id names (`QAT13-40-26/1-S4` is piece `QAT13-40-26/1`), from the code alone. */
function slabPieceOf(id: string): string | null {
  return id.match(SLAB_CODE_PATTERN)?.[1] ?? null;
}

/** The pieces a selection names whose rows the form's own read does not carry. */
function namedLotPieces(
  records: Partial<FactoryRecords>,
  selectedIds: readonly string[]
): string[] {
  const carried = new Set((records.slabs ?? []).map((slab) => getSlabPieceCode(slab)));
  const pieces = new Set<string>();
  for (const id of selectedIds) {
    const piece = slabPieceOf(id);
    if (piece !== null && !carried.has(piece)) {
      pieces.add(piece);
    }
  }
  return [...pieces];
}

/**
 * A resumed lot draft's selection, so the draft opens with the slabs it saved. The draft provider
 * resumes the draft the route names, under the same rule; the reads load the pieces it names before
 * the form mounts.
 */
function recoveredLotSelection(
  entries: FormDraftEntry[],
  role: MembershipRole,
  recoveryId: string | undefined
): string[] {
  const entry = resumedFormDraft(entries, { recoveryId, role, section: "lots" });
  return entry?.section === "lots" ? entry.draft.selectedIds : [];
}

interface LotFormReadsOptions {
  /** The edited lot's code; null on a create route. */
  lotCode: string | null;
  /** The draft the route resumes, from its `draft` param. */
  recoveryId?: string;
  role: MembershipRole;
  /** The slabs a new lot opens with, sent by the organise dialog. */
  startingSlabIds?: string[];
  userId: string;
}

/**
 * The reads a lot create or edit form paints from: the lot's form context and the pieces its
 * opening selection names that the context does not carry. A prefilled create, an edit or a resumed
 * draft is covered by a loading overlay until both land and the drafts store has hydrated, since a
 * recovered draft names its selection. A plain create's reads fill in under the form. An edit's own
 * selection needs no seed: the context carries the lot's pieces.
 */
export function useLotFormReads({
  lotCode,
  recoveryId,
  role,
  startingSlabIds,
  userId,
}: LotFormReadsOptions) {
  const hydrated = useFormDrafts((state) => state.hasHydrated);
  const entries = useFormDrafts((state) => state.entries);
  const context = useLotFormContext(userId, lotCode);
  const recovered = useMemo(
    () => recoveredLotSelection(entries, role, recoveryId),
    [entries, recoveryId, role]
  );
  const opening = useMemo(
    () => [...new Set([...(startingSlabIds ?? []), ...recovered])],
    [recovered, startingSlabIds]
  );
  const named = useMemo(
    () => namedLotPieces(context.data?.records ?? {}, opening),
    [context.data, opening]
  );
  const seeds = useLotSeedSlabs(userId, named);
  return {
    context: context.data,
    contextError: context.error,
    ready: hydrated && !context.isPending && !seeds.loading,
    recovered,
    retrySeeds: seeds.refetch,
    seedError: seeds.error,
    seedRecords: seeds.rows.map((read) => read.records),
  };
}

export type LotFormReads = ReturnType<typeof useLotFormReads>;
