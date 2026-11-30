import type { FactoryRecord } from "@/lib/factory/data";
import type { FactoryRecords } from "@/lib/factory/factory-operations";
import type { FactoryEditRow, FactoryWriteTarget } from "@/types/factory-edit-record";

/**
 * The lot create/edit form's bounded read: the next reference and — when editing — only the edited
 * lot's own row and the slabs of the pieces its members belong to, with their cost subgraph. The
 * form picks pieces and destinations a page at a time through the lot pickers.
 */
export interface LotFormContextRead {
  /** The edited lot's write row: its code, uuid and version; absent for a new lot. */
  edit?: FactoryEditRow;
  nextReference: string;
  records: Partial<FactoryRecords>;
}

/** The write targets a lot dialog resolves from its read; absent falls back to the provider index. */
export interface LotWriteTargets {
  /** The lot receiving the slabs. */
  destination?: FactoryWriteTarget;
  /** The lot the moved slabs leave. */
  source?: FactoryWriteTarget;
}

/** One row of `lot_piece_candidates`: a piece the lot picker offers, with its eligible count. */
export interface LotPieceCandidate {
  blockCode: string;
  /** The slabs of the piece the write guard still accepts (`getUnallocatedPolishedSlabs`). */
  candidateSlabs: number;
  pieceCode: string;
  sawingNumber: number;
}

/**
 * One picked piece's whole slab set, every status included, and its cost subgraph: the per-piece
 * read that keeps the individual grid's unavailable marks and the summary's production cost.
 */
export interface LotPieceSlabsRead {
  piece: string;
  records: Partial<FactoryRecords>;
}

/**
 * One row of `lot_destination_options`: a lot a slab may be added to or moved to, with the uuid and
 * version a write addresses. The option value is the `LOT-n` code the draft stores.
 */
export interface LotDestinationOption {
  /** The reference the UI shows and the draft stores, `LOT-n`. */
  lotCode: string;
  /** The lot's uuid. */
  lotId: string;
  lotNumber: number;
  name: string;
  /** The version the read returned. */
  version: number;
}

/**
 * The move-slabs dialog's read: the guard's movable members and a compact projection of the source
 * lot's members, in the global slab order. The dialog reads dimensions, status and the area only;
 * destinations come from `lot_destination_options`.
 */
export interface LotTransferContextRead {
  /** The movable members' codes, in the global slab order `getMovableLotSlabs` keeps. */
  movable: string[];
  /** The source lot's rows in the compact slab shape, newest sawing job first. */
  slabs: FactoryRecord[];
  /** The source lot's uuid, so the move addresses it. */
  sourceLotId: string;
  /** The source lot's version. */
  sourceVersion: number;
}
