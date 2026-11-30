import { fetchClient } from "@/lib/api-utils";
import type {
  LotDestinationOption,
  LotFormContextRead,
  LotPieceCandidate,
  LotPieceSlabsRead,
  LotTransferContextRead,
} from "@/types/lot-form-context";
import type { PagedOptions } from "@/types/paged-options";

/**
 * The lot form's bounded read: the next reference and, when editing, only the edited lot's own rows
 * and its members' cost subgraph. The caller's `signal` cancels a stale read when the form closes
 * or another record opens.
 */
export function fetchLotFormContext(
  userId: string,
  lotCode: string | null,
  signal: AbortSignal
): Promise<LotFormContextRead> {
  const query = lotCode === null ? "" : `?lot=${encodeURIComponent(lotCode)}`;
  return fetchClient(`/api/lots/form-context${query}`, {
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
    signal,
  });
}

/**
 * One page of the lot form's piece picker: the pieces with an eligible polished slab, ordered as
 * the form's option list, filtered by `search` on the server. `block` puts that block's pieces
 * first, which the organise dialog's candidate order did. The route already returns the client's
 * row shape (`pieceCode`, `blockCode`, `candidateSlabs`, `sawingNumber`), so this passes it through.
 */
export function fetchLotPieceCandidates(
  userId: string,
  block: string | null,
  search: string,
  page: number,
  pageSize: number,
  signal: AbortSignal
): Promise<PagedOptions<LotPieceCandidate>> {
  const query = new URLSearchParams({
    page: String(page),
    pageSize: String(pageSize),
    search,
    ...(block === null ? {} : { block }),
  });
  return fetchClient<PagedOptions<LotPieceCandidate>>(`/api/lots/piece-candidates?${query}`, {
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
    signal,
  });
}

/** One picked piece's whole slab set and its cost subgraph, as the route maps them. */
export function fetchLotPieceSlabs(
  userId: string,
  piece: string,
  signal: AbortSignal
): Promise<LotPieceSlabsRead> {
  return fetchClient<LotPieceSlabsRead>(
    `/api/lots/piece-slabs?piece=${encodeURIComponent(piece)}`,
    {
      cache: "no-store",
      headers: { "X-Expected-User-Id": userId },
      signal,
    }
  );
}

/**
 * One page of the lot destination picker: the lots a slab may be added to or moved to, ordered
 * `lot_number desc`, filtered by `search` on the server. `exclude` is the lot a move leaves. The
 * route already returns the client's row shape, so this passes it through.
 */
export function fetchLotDestinationOptions(
  userId: string,
  exclude: string | null,
  search: string,
  page: number,
  pageSize: number,
  signal: AbortSignal
): Promise<PagedOptions<LotDestinationOption>> {
  const query = new URLSearchParams({
    page: String(page),
    pageSize: String(pageSize),
    search,
    ...(exclude === null ? {} : { exclude }),
  });
  return fetchClient<PagedOptions<LotDestinationOption>>(`/api/lots/destination-options?${query}`, {
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
    signal,
  });
}

/** The move-slabs dialog's movable members and compact source rows for one source lot. */
export function fetchLotTransferContext(
  userId: string,
  lotCode: string,
  signal: AbortSignal
): Promise<LotTransferContextRead> {
  return fetchClient(`/api/lots/transfer-context?lot=${encodeURIComponent(lotCode)}`, {
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
    signal,
  });
}
