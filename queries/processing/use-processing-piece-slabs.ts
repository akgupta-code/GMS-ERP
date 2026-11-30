"use client";

import { useQueries, useQuery } from "@tanstack/react-query";
import { fetchSlabScrapPieceSlabs } from "@/fetchers/slab-scrap-candidates";
import type { FactoryRecord } from "@/lib/factory/data";
import { processingKeys } from "@/queries/processing/keys";

/** One piece's rows as the processing form keeps them, every status included. */
export interface ProcessingPieceSlabs {
  piece: string;
  slabs: FactoryRecord[];
}

/**
 * One chosen piece's slabs, every status included, so the individual grid still marks the sold
 * and scrapped siblings unavailable. The form loads a piece when the picker shows it, never the
 * whole queue; the read is the scrap dialog's, so both offer the same rows.
 */
export function useProcessingPieceSlabs(userId: string, piece: string | null) {
  return useQuery({
    enabled: piece !== null,
    queryFn: ({ signal }) => fetchSlabScrapPieceSlabs(userId, piece ?? "", signal),
    queryKey: processingKeys.pieceSlabs(userId, piece ?? ""),
  });
}

/**
 * The pieces a draft or a shortcut names before the form opens, read together so the draft's
 * selection and its processed area are those of the saved slabs. No pieces means no reads.
 */
export function useProcessingSeedSlabs(userId: string, pieces: readonly string[]) {
  const results = useQueries({
    queries: pieces.map((piece) => ({
      queryFn: ({ signal }: { signal: AbortSignal }) =>
        fetchSlabScrapPieceSlabs(userId, piece, signal),
      queryKey: processingKeys.pieceSlabs(userId, piece),
    })),
  });
  const rows: ProcessingPieceSlabs[] = [];
  for (const result of results) {
    if (result.data !== undefined) {
      rows.push({ piece: result.data.piece, slabs: result.data.slabs });
    }
  }
  return {
    error: results.find((result) => result.error !== null)?.error ?? null,
    loading: results.some((result) => result.isPending),
    refetch: async () => {
      await Promise.all(results.map((result) => result.refetch()));
    },
    rows,
  };
}
