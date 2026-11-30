"use client";

import { useQueries, useQuery } from "@tanstack/react-query";
import { fetchLotPieceSlabs } from "@/fetchers/lot-form-context";
import { lotsKeys } from "@/queries/lots/keys";
import type { LotPieceSlabsRead } from "@/types/lot-form-context";

/**
 * One chosen piece's whole slab set and its cost subgraph. The form loads a piece when the picker
 * shows it, never the whole inventory; the rows keep the individual grid's unavailable siblings and
 * the summary's production cost identical to the whole-scope read.
 */
export function useLotPieceSlabs(userId: string, piece: string | null) {
  return useQuery({
    enabled: piece !== null,
    queryFn: ({ signal }) => fetchLotPieceSlabs(userId, piece ?? "", signal),
    queryKey: lotsKeys.pieceSlabs(userId, piece ?? ""),
  });
}

/**
 * The pieces a draft or a start selection names that the form's own read does not carry, read
 * together so the saved selection and its area and cost are those of the saved slabs. No pieces
 * means no reads.
 */
export function useLotSeedSlabs(userId: string, pieces: readonly string[]) {
  const results = useQueries({
    queries: pieces.map((piece) => ({
      queryFn: ({ signal }: { signal: AbortSignal }) => fetchLotPieceSlabs(userId, piece, signal),
      queryKey: lotsKeys.pieceSlabs(userId, piece),
    })),
  });
  const rows: LotPieceSlabsRead[] = [];
  for (const result of results) {
    if (result.data !== undefined) {
      rows.push(result.data);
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
