import { useQuery } from "@tanstack/react-query";
import { fetchSlabScrapPieceSlabs } from "@/fetchers/slab-scrap-candidates";
import { scrapKeys } from "@/queries/scrap/keys";

/**
 * One chosen piece's slabs for the scrap dialog. The scrap candidates are every live slab, so
 * the dialog never reads them all: it asks for the piece the picker is showing.
 */
export function useSlabScrapPieceSlabs(userId: string, piece: string | null) {
  return useQuery({
    enabled: piece !== null,
    queryFn: ({ signal }) => fetchSlabScrapPieceSlabs(userId, piece ?? "", signal),
    queryKey: scrapKeys.pieceSlabs(userId, piece ?? ""),
  });
}
