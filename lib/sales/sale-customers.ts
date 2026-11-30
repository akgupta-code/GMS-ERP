import type { FactoryDraft } from "@/lib/factory/factory-operations";
import type { MasterRecord } from "@/lib/masters/master-data";
import type { BookingCustomer } from "@/types/sale-bookings";

// The booking form names its customer from the booking list's ids, not a master list.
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

export function saleCustomerLabel(draft: FactoryDraft): string {
  return (draft.customers?.length ?? 0) > 1 ? "Customers (legacy)" : "Customer";
}
