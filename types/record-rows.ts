/**
 * What one row's actions, detail sheet and phone list read instead of a shared record set. A domain
 * read computes each value where it builds the row; `lib/factory/record-rows.ts` fills a flag the
 * row does not carry with its section's edit rule.
 *
 * Rows stay `FactoryRecord`s: a server table's row mapper attaches this object as `rowData`, so the
 * same flags serve the desktop row, the phone list and the sheet opened from that row.
 */
export interface RecordRowData<TDetailPreview = unknown> {
  /** The action flags the row offers. */
  capabilities?: RecordRowCapabilities;
  /**
   * The details sheet's first paint, built from the row by the domain's own preview mapper. It
   * never enters the query cache: the sheet uses it only until the record's detail read lands.
   */
  detailPreview?: TDetailPreview;
  /** A booking row's dispatch state, for the dispatch action and its badge. */
  dispatch?: RecordRowDispatchState;
  /** The phone list's summary lines. */
  summary?: RecordRowMobileSummary;
  /** The stored id and version a write from this row addresses, such as a delete. */
  target?: RecordRowTarget;
}

/** The uuid and version one row's write addresses; the version guards against a stale delete. */
export interface RecordRowTarget {
  id: string;
  version: number;
}

/** The action flags one row offers. */
export interface RecordRowCapabilities {
  /**
   * The row may be deleted: the reader is an administrator and the record's own leaf test passes
   * (nothing downstream uses it). The server computes this with the same test its delete RPC runs.
   */
  canDelete?: boolean;
  /**
   * The row may be opened in the editor: the section is editable for the reader and the row can be
   * written, `canEditFactoryRecord` per section and `canEditBooking` for a booking.
   */
  canEdit?: boolean;
  /** A lot row may move slabs between lots: the reader may edit lots. */
  canMoveSlabs?: boolean;
  /** A lot row offers Start measurement: the lot is `Available`. */
  canStartMeasurement?: boolean;
  /** A booking row has a change or a dispatch request waiting, so its table polls. */
  pendingDispatch?: boolean;
  /** A slab row is reserved by an active booking, so its status reads `Reserved`. */
  reserved?: boolean;
}

/** A booking row's dispatch state: whether a load may go now, and what the badge paints. */
export interface RecordRowDispatchState {
  canDispatch: boolean;
  /** The badge's word: `Ready`, `Needs pricing`, or the booking's own status while inactive. */
  label: string;
  /** False for a cancelled or dispatched booking, which paints no dispatch action. */
  visible: boolean;
}

/**
 * The phone list's summary, one variant per surface, so the list paints the same markup as before
 * from values its own read computed.
 */
export type RecordRowMobileSummary =
  | {
      kind: "lot";
      /** Available slab count. */
      available: string;
      /** Cumulative area, sq. ft. */
      area: string;
      /** The reference rate, as the summary prints it. */
      quotedPrice: string;
      /** Reserved slab count. */
      reserved: string;
      /** Total slab count. */
      total: string;
    }
  | {
      kind: "booking";
      /** Dispatched slab count. */
      dispatched: string;
      /** The dispatch state, painted as a badge on a dispatch row. */
      readiness: RecordRowDispatchState | null;
      /** Remaining slab count. */
      remaining: string;
      /** Remaining billed area, sq. ft. */
      remainingArea: string;
    }
  | {
      kind: "text";
      /** An extra right-hand figure, e.g. a block's price for an administrator. */
      meta?: string;
      /** The row's context line. */
      text: string;
    };
