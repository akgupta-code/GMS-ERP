import type { FactoryDraft } from "@/lib/factory/factory-operations";
import type { MasterRecord } from "@/lib/masters/master-data";
import type { BookingCustomer } from "@/types/sale-bookings";

/** Same rule as `saleCustomerName`, for the booking lists that hold `BookingCustomer` rows. */
export function bookingCustomerName(draft: FactoryDraft, customers: BookingCustomer[]): string {
  if (draft.customerId) {
    return (
      customers.find((customer) => customer.customerId === draft.customerId)?.name ??
      "Customer unavailable"
    );
  }
  return draft.customers?.join(", ") ?? "";
}

export function withSaleCustomer(
  draft: FactoryDraft,
  customerId: string | undefined
): FactoryDraft {
  const { customers: _legacyCustomers, ...rest } = draft;
  return { ...rest, customerId };
}

export function prepareSaleCustomerDraft(
  draft: FactoryDraft,
  customers: MasterRecord[]
): FactoryDraft {
  if (draft.customerId || draft.customers?.length !== 1) {
    return draft;
  }
  const matches = customers.filter((customer) => customer.values.name === draft.customers?.[0]);
  return matches.length === 1 ? withSaleCustomer(draft, matches[0].id) : draft;
}

export function saleCustomerName(draft: FactoryDraft, customers: MasterRecord[]): string {
  if (draft.customerId) {
    return (
      customers.find((customer) => customer.id === draft.customerId)?.values.name ??
      "Customer unavailable"
    );
  }
  return draft.customers?.join(", ") ?? "";
}

export function saleCustomerLabel(draft: FactoryDraft): string {
  return (draft.customers?.length ?? 0) > 1 ? "Customers (legacy)" : "Customer";
}

export function validateSaleCustomer(
  draft: FactoryDraft,
  customers: MasterRecord[],
  allowLegacyCustomers = false
): string | null {
  const legacyNames = draft.customers ?? [];
  // Only historical replay may keep name-based sales. New entries and edits must use one ID.
  if (allowLegacyCustomers && !draft.customerId && legacyNames.length > 0) {
    return legacyNames.every((name) => customers.some((customer) => customer.values.name === name))
      ? null
      : "A customer linked to this historical sale no longer exists.";
  }
  if (
    legacyNames.length > 0 ||
    !draft.customerId ||
    !customers.some((customer) => customer.id === draft.customerId)
  ) {
    return "Select one existing customer for this sale.";
  }
  return null;
}
