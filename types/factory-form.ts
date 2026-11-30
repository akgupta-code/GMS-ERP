import type { FactorySectionId } from "@/lib/factory/data";
import type { FactoryDraft } from "@/lib/factory/factory-operations";
import type { FactoryWriteIds } from "@/types/factory-edit-record";
import type { FactoryFormContext } from "@/types/factory-form-context";
import type { ProcessingStart } from "@/types/production-reports";
import type { SaleBooking } from "@/types/sale-booking";
import type { BookingCustomer } from "@/types/sale-bookings";

/** What a form hands its save: the stable create key, and any uuids its own read supplied. */
export interface FactoryFormSaveContext {
  /** The code-to-uuid pairs the write needs beyond the draft itself, from the form's read. */
  ids?: FactoryWriteIds;
  /** A stable create key; the app reuses the form-draft id. */
  requestId?: string;
}

export interface FactoryFormInput {
  initialDraft?: FactoryDraft;
  onCancel: () => void;
  onSave: (draft: FactoryDraft, context?: FactoryFormSaveContext) => void | Promise<void>;
  section: FactorySectionId;
  startingProcess?: ProcessingStart;
  startingSlabIds?: string[];
}

/** What `useFactoryOperationForm` accepts: the form's own read and the master data it picks from. */
export type FactoryOperationFormInput = FactoryFormInput & {
  context: FactoryFormContext;
  /**
   * A create whose next reference may still be unknown — its own read is pending, or it resumed a
   * draft saved before that read landed: the draft starts blank and takes `context.nextReference`
   * once it is known. An edit never sets it, and a draft that already has an id keeps it.
   */
  awaitingReference?: boolean;
  master: import("@/lib/masters/master-data").MasterData;
  prepareDraftForSubmit?: (draft: FactoryDraft) => FactoryDraft;
};

export interface SaleBookingFormInput {
  context: FactoryFormContext;
  /** The customer lookup the workspace already loads; the context no longer carries it. */
  customers: BookingCustomer[];
  /** Whether the booking being edited already has dispatches (its dates lock). */
  hasDispatches: boolean;
  initialCustomerId?: string;
  initialDraft?: FactoryDraft;
  initialLotId?: string;
  /** The draft's lots the workspace is still reading; each shows its loading row. */
  loadingLotCodes: readonly string[];
  onCancel: () => void;
  /** Reports the draft's lots, so the workspace reads the ones the context does not carry. */
  onLotsChange: (lotIds: readonly string[]) => void;
  onSave: (draft: FactoryDraft, context?: { requestId?: string }) => void | Promise<void>;
  /** The slabs another active booking reserves, from the form's own read. */
  reservedSlabIds: ReadonlySet<string>;
}

/** What `useSaleBookingForm` accepts: the form's own read. */
export type SaleBookingFormValues = SaleBookingFormInput;

export interface DispatchFormInput {
  booking: SaleBooking;
  context: FactoryFormContext;
  /** The customer lookup the workspace already loads. */
  customers: BookingCustomer[];
  onCancel: () => void;
  onSave: (date: string, selectedIds: string[]) => void | Promise<void>;
}
