import { fetchClient } from "@/lib/api-utils";
import type { FactoryRecord } from "@/lib/factory/data";
import { mapFormSlabRows } from "@/lib/mappers/form-records";
import type { FormSlabRow } from "@/types/form-slab-row";

interface ScrapPiecesResponse {
  pieces: string[];
}

interface ScrapPieceSlabsResponse {
  piece: string;
  slabs: FormSlabRow[];
}

/** The pieces that hold at least one slab the scrap dialog may offer, in slab-list order. */
export function fetchSlabScrapPieces(userId: string, signal: AbortSignal): Promise<string[]> {
  return fetchClient<ScrapPiecesResponse>("/api/scrap/pieces", {
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
    signal,
  }).then((data) => data.pieces);
}

/**
 * One piece's slabs, every status included: the dialog still shows the sold and scrapped
 * siblings of the piece as unavailable.
 */
export function fetchSlabScrapPieceSlabs(
  userId: string,
  piece: string,
  signal: AbortSignal
): Promise<{ piece: string; slabs: FactoryRecord[] }> {
  const query = new URLSearchParams({ piece });
  return fetchClient<ScrapPieceSlabsResponse>(`/api/scrap/piece-slabs?${query}`, {
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
    signal,
  }).then((data) => ({ piece: data.piece, slabs: mapFormSlabRows(data.slabs) }));
}
