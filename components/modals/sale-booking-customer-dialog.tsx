"use client";

import { useCallback } from "react";
import { SaleBookingCustomerForm } from "@/components/forms/main/sale-booking-customer-form";
import {
  BackDismissibleDialog,
  BackDismissibleDialogContent,
} from "@/components/modals/shared/back-dismissible-dialog";
import { useSessionUserId } from "@/components/providers/session-user-provider";
import { DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useBookingCustomers } from "@/queries/booking-customers/use-booking-customers";
import type { BookingCustomer } from "@/types/sale-bookings";

interface SaleBookingCustomerDialogProps {
  /** Inline creation is hidden from employees. */
  allowCreateCustomer?: boolean;
  /** Off on `/bookings/new`, where the route's own history entry is the one Back pops. */
  backDismissible?: boolean;
  /**
   * The customer lookup the caller read. Without one the dialog reads the same lookup itself, so a
   * caller that has no list yet still offers every customer.
   */
  customers?: readonly BookingCustomer[];
  onContinue: (customerId: string) => void;
  onOpenChange: (open: boolean) => void;
  open: boolean;
}

export function SaleBookingCustomerDialog({
  allowCreateCustomer,
  backDismissible,
  customers,
  onContinue,
  onOpenChange,
  open,
}: SaleBookingCustomerDialogProps) {
  const cancel = useCallback(() => onOpenChange(false), [onOpenChange]);
  const userId = useSessionUserId();
  const lookup = useBookingCustomers(userId, open && customers === undefined);
  return (
    <BackDismissibleDialog
      backDismissible={backDismissible}
      onOpenChange={onOpenChange}
      open={open}
    >
      <BackDismissibleDialogContent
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
          />
        )}
      </BackDismissibleDialogContent>
    </BackDismissibleDialog>
  );
}
