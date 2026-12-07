import type { FactoryRecords } from "@/lib/factory/factory-operations";
import type { BlockNumberingRule } from "@/lib/masters/block-numbering";
import type { FactoryEditRow, FactoryWriteIds } from "@/types/factory-edit-record";

/** The highest existing block serial of one quarry in one marking year. */
export interface FactoryFormBlockNumbering {
  highestSerial: number;
  /** The quarry name, kept for a read that predates the id. */
  quarry: string;
  /** The quarry id the draft's `quarry` value carries. */
  quarryId?: string;
  /** The four-digit marking year, e.g. 2026. */
  year: number;
}

/** One quarry's code and opening numbering, so a block code needs no quarry list. */
export interface FactoryFormQuarry {
  abbreviation: string;
  /**
   * The highest serial ever issued for the quarry across all years, deleted blocks included. Read
   * only under the per-quarry rule; absent before the server sends it.
   */
  highestSerial?: number;
  /** The opening block number, as exact integer text; null while unset. */
  openingNumber: string | null;
  /** The opening marking year; null while unset. */
  openingYear: number | null;
  quarryId: string;
}

/**
 * The rows and references one factory form may read instead of the provider's whole record set.
 *
 * `records` is the same shape the pure helpers already take, so `operationSummary`,
 * `selectableRecords`, `getSawingTotals` and the pickers run unchanged over the rows a form
 * did read — never over the history. Every list a form leaves out stays empty, and a rule that
 * needed a row outside the context is the server's (it raises the same message).
 *
 * Each section fills only what it uses:
 *
 * - blocks: the purchase's own block (edit) and `nextReference`/`blockNumbering`/`nextPurchaseId`.
 * - receiving: the unreceived blocks of the chosen quarry (`blocks`, also the picker), the
 *   receipt's own selected blocks and lines (edit), and the edited receipt (`receiving`).
 * - pieces: the picked receipt line's `blocks`/`receiving` original, the input piece revision,
 *   the block's existing pieces (output codes) and the picker's blocks and pieces.
 * - sawing: the picked dressed piece (`pieces`), its `sawing` job (edit) and the draft's slabs.
 * - slabs: the edited slab, its sawing job and that job's pieces/slabs.
 * - processing: the slabs of the selected stage's previous stage (`slabs`, also the picker) and
 *   the entry's own selected slabs and consumable rows (edit).
 * - lots: the picked slabs (`slabs`, also the picker), the active `bookings` and the edited lot.
 * - bookings: the edited or dispatched booking's own row, the draft's lots and their member
 *   `slabs`; the reservations come from the slab rows.
 *
 * Rows must keep the mapper's derived `status`, `party` and `operation` values: the shared
 * pickers re-apply `selectableRecords` over them, and the edit locks read `status`.
 */
export interface FactoryFormContext {
  /**
   * The highest existing block serial per quarry and marking year, so a block form can show the
   * next generated code while its quarry or marked date changes. A block form must supply this
   * (or `nextReference`) with real data: numbering falls back to the rows in `records`, so a
   * context without them would offer a code that already exists.
   */
  blockNumbering?: FactoryFormBlockNumbering[];
  /**
   * The saved row this read was for, when it was read for an edit: its code, the uuid and version a
   * save addresses, and whether the row may be edited. A form-context route fills it from the row
   * it already returned; an editor passes it to the domain's edit source.
   */
  edit?: FactoryEditRow;
  /** The next purchase reference of a purchase batch, `PUR-7`. */
  nextPurchaseId?: string;
  /**
   * The next reference a new draft starts with: `PRC-80`, `LOT-72`, `BKG-12`, `PUR-7`, or the
   * first block code of a purchase batch. Absent when the form cannot know it, in which case the
   * draft is numbered from the rows in `records`.
   */
  nextReference?: string;
  /**
   * Create-time values a small read supplies instead of the full list, e.g. the processing
   * stage the next entry continues (`stage`) or the first picker value a candidate read returns.
   */
  nextValues?: Record<string, string>;
  /**
   * The block numbering rule the server applies. Absent means `per_year`, the rule codes were
   * issued under, so an older server response still predicts the right code.
   */
  numberingRule?: BlockNumberingRule;
  /** Every quarry's code and opening numbering, so a block code needs no quarry list. */
  quarries?: FactoryFormQuarry[];
  /** The rows this form reads. See the interface note for what each section supplies. */
  records: FactoryRecords;
  /**
   * The code-to-uuid pairs a write names beyond the draft itself, from the rows this read returned
   * (a dressing entry's `DRS-n` and uuid). A save without a pair it needs refuses instead of guessing.
   */
  writeIds?: FactoryWriteIds;
}

/** What a form passes when building a context: any subset of the record set. */
export interface FactoryFormContextInput extends Omit<FactoryFormContext, "records"> {
  records?: Partial<FactoryRecords>;
}
