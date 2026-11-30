import { useQuery } from "@tanstack/react-query";
import { fetchSlabScrapPieces } from "@/fetchers/slab-scrap-candidates";
import { scrapKeys } from "@/queries/scrap/keys";

/** The scrap dialog's piece options; the dialog loads one piece's slabs at a time. */
export function useSlabScrapPieces(userId: string) {
  return useQuery({
    queryFn: ({ signal }) => fetchSlabScrapPieces(userId, signal),
    queryKey: scrapKeys.pieces(userId),
  });
}
