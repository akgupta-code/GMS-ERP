import type { FactorySectionId } from "@/lib/factory/data";
import type { FactoryDraft } from "@/lib/factory/factory-operations";
import type { FactoryWriteIds, FactoryWriteTarget } from "@/types/factory-edit-record";

export interface FactoryRecordSaveInput {
  draft: FactoryDraft;
  editingId: string | null;
  /**
   * The code-to-uuid pairs the payload needs beyond its own row, from the form context (a dressing
   * entry's source piece). A save without the pair it needs refuses instead of guessing.
   */
  ids?: FactoryWriteIds;
  /** Stable create key; the app reuses the form-draft id. */
  requestId: string | null;
  section: FactorySectionId;
  /** The server row the edit writes to, from the edit loader. */
  target?: FactoryWriteTarget;
}

export interface FactoryRecordSaveResult {
  /** The saved purchase reference. */
  purchaseId: string | null;
  /** Row to highlight after saving. */
  selectedId: string | null;
}

export interface LotSlabAddInput {
  /** The destination lot reference, `LOT-n`. */
  lotCode: string;
  /** Stable command key; the app reuses the form-draft id. */
  requestId: string | null;
  slabCodes: string[];
  /** The destination lot's server row, from the dialog's read. */
  target?: FactoryWriteTarget;
}

export interface LotSlabTransferInput {
  /** The destination lot's server row, from the dialog's read. */
  destination?: FactoryWriteTarget;
  /** The destination lot reference, `LOT-n`. */
  destinationCode: string;
  requestId: string | null;
  slabCodes: string[];
  /** The source lot's server row, from the dialog's read. */
  source?: FactoryWriteTarget;
  /** The source lot reference, `LOT-n`. */
  sourceCode: string;
}

export interface LotSlabAddResult {
  lotCode: string;
}

export interface LotSlabTransferResult {
  destinationCode: string;
  sourceCode: string;
}

export interface SlabScrapRecordInput {
  reason: string;
  /** Stable command key; the app reuses the form-draft id. */
  requestId: string | null;
  /** Selected slab codes in selection order. */
  selectedIds: string[];
}

export interface SlabScrapRecordResult {
  /** The recorded entry's reference, `SCR-n`. */
  scrapCode: string;
}

export interface BookingSaveInput {
  draft: FactoryDraft;
  /** The `BKG-n` being edited; null for a new booking. */
  editingId: string | null;
  /** The revision the editor opened; required when editing. */
  expectedRevision: number | null;
  /** The lot and slab uuids the payload names, from the booking form context. */
  ids?: FactoryWriteIds;
  /** The booking's server row when editing, from the booking form context. */
  recordId?: string;
  /** Stable create and dispatch key; the app reuses the form-draft id. */
  requestId: string | null;
}

export interface BookingSaveResult {
  /** True when an employee's edit became a proposal awaiting approval. */
  pendingChange: boolean;
  /** The saved booking's reference, `BKG-n`. */
  selectedId: string;
}

export interface BookingReviewInput {
  approve: boolean;
  /** The booking reference, `BKG-n`. */
  bookingCode: string;
  expectedRevision: number;
  /** The booking's server row, from the detail read. */
  recordId?: string;
}

export interface BookingCancelInput {
  /** The booking reference, `BKG-n`. */
  bookingCode: string;
  expectedRevision: number;
  /** The booking's server row, from the detail read. */
  recordId?: string;
}

export interface BookingDispatchInput {
  /** The booking reference, `BKG-n`. */
  bookingCode: string;
  /** `YYYY-MM-DD`. */
  dispatchedOn: string;
  expectedRevision: number;
  /** The slabs' uuids, from the booking form context. */
  ids?: FactoryWriteIds;
  /** The booking's server row, from the booking form context. */
  recordId?: string;
  requestId: string | null;
  /** Slab codes of the remaining selection, in dispatch order. */
  selectedIds: string[];
}

export interface BookingDispatchRequestInput {
  /** The booking reference, `BKG-n`. */
  bookingCode: string;
  expectedRevision: number;
  /** The slabs' uuids, from the booking form context. */
  ids?: FactoryWriteIds;
  /** The booking's server row, from the booking form context. */
  recordId?: string;
  /** Stable request key; the app reuses the form-draft id. */
  requestId: string | null;
  /** Slab codes of the requested load, in dispatch order. */
  selectedIds: string[];
}

export interface BookingDispatchReviewInput {
  approve: boolean;
  /** The booking reference, `BKG-n`. */
  bookingCode: string;
  expectedRevision: number;
  /** The booking's server row, from the detail read. */
  recordId?: string;
}

export interface BookingDispatchWithdrawInput {
  /** The booking reference, `BKG-n`. */
  bookingCode: string;
  expectedRevision: number;
  /** The booking's server row, from the detail read. */
  recordId?: string;
}
