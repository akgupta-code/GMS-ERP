"use client";

import { useCallback } from "react";
import { SaleBookingCustomerForm } from "@/components/forms/main/sale-booking-customer-form";
import { useSessionUserId } from "@/components/providers/session-user-provider";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { FactoryRecords } from "@/lib/factory/factory-operations";
import { useBookingCustomers } from "@/queries/booking-customers/use-booking-customers";
import type { BookingCustomer } from "@/types/sale-bookings";

interface SaleBookingCustomerDialogProps {
  /** Inline creation is hidden from employees. */
  allowCreateCustomer?: boolean;
  /**
   * The customer lookup the caller read. Without one the dialog reads the same lookup itself, so a
   * caller that has no list yet still offers every customer.
   */
  customers?: readonly BookingCustomer[];
  onContinue: (customerId: string) => void;
  onOpenChange: (open: boolean) => void;
  open: boolean;
  /** The factory rows the customer master sheet names; absent reads as none. */
  records?: FactoryRecords;
}

export function SaleBookingCustomerDialog({
  allowCreateCustomer,
  customers,
  onContinue,
  onOpenChange,
  open,
  records,
}: SaleBookingCustomerDialogProps) {
  const cancel = useCallback(() => onOpenChange(false), [onOpenChange]);
  const userId = useSessionUserId();
  const lookup = useBookingCustomers(userId, open && customers === undefined);
  return (
    <Dialog onOpenChange={onOpenChange} open={open}>
      <DialogContent
        aria-describedby={undefined}
        className="erp-mobile-overlay max-h-[90dvh] overflow-y-auto sm:max-w-2xl"
      >
        <DialogHeader className="pr-8">
          <DialogTitle>Select customer</DialogTitle>
        </DialogHeader>
        {open === true && (
          <SaleBookingCustomerForm
            allowCreateCustomer={allowCreateCustomer}
            customers={customers ?? lookup.data ?? []}
            onCancel={cancel}
            onContinue={onContinue}
            records={records}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
