"use client";

import { useCallback } from "react";
import { ContractorPaymentForm } from "@/components/forms/main/contractor-payment-form";
import {
  BackDismissibleSheet,
  BackDismissibleSheetContent,
} from "@/components/sheets/shared/back-dismissible-sheet";
import { SheetHeader, SheetTitle } from "@/components/ui/sheet";
import type { ContractorPayment } from "@/types/contractor";

interface ContractorPaymentSheetProps {
  editingPayment: ContractorPayment | null;
  onCancelPayment: () => void;
  onSavePayment: (payment: ContractorPayment) => void;
  paymentDraftCycle: number;
  paymentOpen: boolean;
  selectedStartDate: string;
}

export function ContractorPaymentSheet({
  editingPayment,
  onCancelPayment,
  onSavePayment,
  paymentDraftCycle,
  paymentOpen,
  selectedStartDate,
}: ContractorPaymentSheetProps) {
  const closePayment = useCallback(
    (open: boolean) => {
      if (!open) onCancelPayment();
    },
    [onCancelPayment]
  );

  return (
    <BackDismissibleSheet onOpenChange={closePayment} open={paymentOpen}>
      <BackDismissibleSheetContent className="erp-mobile-overlay erp-details-sheet">
        <SheetHeader>
          <SheetTitle>{editingPayment ? "Edit payment" : "Add payment"}</SheetTitle>
        </SheetHeader>
        <ContractorPaymentForm
          key={editingPayment?.id ?? `new-payment-${paymentDraftCycle}`}
          onCancel={onCancelPayment}
          onSave={onSavePayment}
          payment={editingPayment ?? undefined}
          startDate={selectedStartDate}
        />
      </BackDismissibleSheetContent>
    </BackDismissibleSheet>
  );
}
