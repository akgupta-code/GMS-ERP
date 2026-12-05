"use client";

import { useQuery } from "@tanstack/react-query";
import type { ProcessingStage } from "@/constants/consumables";
import { fetchProcessingCandidates } from "@/fetchers/processing-form";
import { fetchSlabScrapPieceSlabs } from "@/fetchers/slab-scrap-candidates";
import type { ProcessingStartRoute } from "@/lib/validations/processing-start";
import { processingKeys } from "@/queries/processing/keys";

/** The largest page the picker's read accepts (`MAX_OPTION_PAGE_SIZE`). */
const CANDIDATE_PAGE_SIZE = 50;

/**
 * The pieces of `blockCode` that wait for `stage`. The first page gives the total, and the rest of
 * the queue is read in parallel, so a piece on a later page is not missed.
 */
async function readBlockPieces(
  userId: string,
  stage: ProcessingStage,
  blockCode: string,
  signal: AbortSignal
): Promise<string[]> {
  const first = await fetchProcessingCandidates(userId, stage, "", 1, CANDIDATE_PAGE_SIZE, signal);
  const pageCount = Math.ceil(first.total / CANDIDATE_PAGE_SIZE);
  const laterPages = Array.from({ length: Math.max(pageCount - 1, 0) }, (_, index) => index + 2);
  const later = await Promise.all(
    laterPages.map((page) =>
      fetchProcessingCandidates(userId, stage, "", page, CANDIDATE_PAGE_SIZE, signal)
    )
  );
  return [first, ...later]
    .flatMap((result) => result.rows)
    .filter((candidate) => candidate.blockCode === blockCode)
    .map((candidate) => candidate.pieceCode);
}

/**
 * The slab ids of a block's waiting pieces, read by the form itself when a new log opens from the
 * overview. The form keeps the ones its stage can process, so the overview's own list is not needed.
 * Never cached: a waiting slab that another write moved must not start the log.
 */
export function useProcessingStartSlabs(userId: string, start: ProcessingStartRoute | null) {
  return useQuery({
    enabled: start !== null,
    queryFn: async ({ signal }) => {
      if (start === null) return [];
      const pieces = await readBlockPieces(userId, start.stage, start.block, signal);
      const reads = await Promise.all(
        pieces.map((piece) => fetchSlabScrapPieceSlabs(userId, piece, signal))
      );
      return reads.flatMap((read) => read.slabs.map((slab) => slab.id));
    },
    queryKey: processingKeys.startSlabs(userId, start?.stage ?? "", start?.block ?? ""),
    staleTime: 0,
  });
}
