import type { LotTableParams } from "@/types/lots";

/**
 * Each read has its own subtree so the invalidation map (`queries/invalidation.ts`) can refresh
 * exactly the open reads a write can change. Nothing nests under another domain's list: the lot
 * sheet and the lot form contexts are their own keys, so sawing, processing, slab, dressing,
 * purchase, receipt and scrap writes can name them without refreshing the lot table.
 */
export const lotsKeys = {
  all: ["lots"] as const,
  /**
   * The destination picker's pages, one entry per search; the paged search appends the page size.
   * `exclude` is the lot a move leaves, which is never offered.
   */
  destination: (userId: string, exclude: string | null, search: string) =>
    [...lotsKeys.destinations(userId, exclude), search] as const,
  /** One destination picker's pages, for one excluded lot. */
  destinations: (userId: string, exclude: string | null) =>
    [...lotsKeys.destinationsRoot(userId), exclude] as const,
  /** Every lot destination picker of one user, whatever the source. */
  destinationsRoot: (userId: string) => [...lotsKeys.all, "destinations", userId] as const,
  detail: (userId: string, lotCode: string) => [...lotsKeys.details(userId), lotCode] as const,
  /** Every open lot sheet. */
  details: (userId: string) => [...lotsKeys.all, "detail", userId] as const,
  filterOptions: (userId: string) => [...lotsKeys.all, "filter-options", userId] as const,
  formContext: (userId: string, lotCode: string | null) =>
    [...lotsKeys.formContexts(userId), lotCode] as const,
  /** Every open lot form's candidates and preview rows. */
  formContexts: (userId: string) => [...lotsKeys.all, "form-context", userId] as const,
  /** The signed links for one draft's stored images, keyed by its sorted paths. */
  imageLinks: (userId: string, storagePaths: readonly string[]) =>
    [...lotsKeys.images(userId), "links", [...storagePaths].sort()] as const,
  /** One lot's images; the prefix `images(userId)` is what the lot write invalidates. */
  images: (userId: string) => [...lotsKeys.all, "images", userId] as const,
  list: (userId: string) => [...lotsKeys.all, "list", userId] as const,
  lotImages: (userId: string, lotCode: string) => [...lotsKeys.images(userId), lotCode] as const,
  /** Every lot form picker page and picked piece. */
  picker: (userId: string) => [...lotsKeys.all, "picker", userId] as const,
  /**
   * The lot form's piece picker: one search's pages (the paged search appends the page size) and
   * one picked piece's rows. Its own subtree, because only a write that moves a slab's stage,
   * status or membership can change it.
   */
  pieceCandidate: (userId: string, block: string | null, search: string) =>
    [...lotsKeys.pieceCandidates(userId, block), search] as const,
  /** One block-preference's piece picker pages. */
  pieceCandidates: (userId: string, block: string | null) =>
    [...lotsKeys.picker(userId), "pieces", block] as const,
  /** One picked piece's slab rows and cost subgraph. */
  pieceSlabs: (userId: string, piece: string) =>
    [...lotsKeys.picker(userId), "piece-slabs", piece] as const,
  table: (userId: string, params: LotTableParams) =>
    [...lotsKeys.list(userId), "table", params] as const,
  transferContext: (userId: string, lotCode: string) =>
    [...lotsKeys.transferContexts(userId), lotCode] as const,
  transferContexts: (userId: string) => [...lotsKeys.all, "transfer-context", userId] as const,
};
