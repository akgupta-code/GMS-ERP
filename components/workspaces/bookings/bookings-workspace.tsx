"use client";

import { DeleteRecordDialog } from "@/components/modals/delete-record-dialog";
import { SaleBookingCustomerDialog } from "@/components/modals/sale-booking-customer-dialog";
import { SaleBookingDetailsSheet } from "@/components/sheets/sale-booking-details-sheet";
import { SaleBookingTable } from "@/components/tables/sale-booking-table";
import { FactoryRecordWorkspace } from "@/components/workspaces/shared/factory-record-workspace";
import { useBookingsWorkspace } from "@/hooks/use-bookings-workspace";

interface BookingsWorkspaceProps {
  /** Shows the customer picker over the list: the `/bookings/new` page. */
  picker?: boolean;
}

export function BookingsWorkspace({ picker = false }: BookingsWorkspaceProps) {
  const workspace = useBookingsWorkspace({ picker });
  return (
    <FactoryRecordWorkspace
      details={
        <SaleBookingDetailsSheet
          key={workspace.selectedBookingCode}
          onCancelBooking={workspace.cancelBooking}
          onClose={workspace.closeDetails}
          onDelete={workspace.removal.request}
          onDispatch={workspace.prepareDispatch}
          onEdit={workspace.editSelectedRecord}
          onReview={workspace.reviewBooking}
          onReviewDispatch={workspace.reviewDispatch}
          onWithdrawDispatch={workspace.withdrawDispatch}
          record={workspace.selectedRecord}
          returnFocus={workspace.detailsTriggerRef}
          workspace="bookings"
        />
      }
      fixedTable={workspace.view === "table"}
      overlays={
        <>
          <SaleBookingCustomerDialog
            backDismissible={false}
            customers={workspace.customerRecords}
            onContinue={workspace.continueBooking}
            onOpenChange={workspace.closeCustomer}
            open={workspace.customerOpen}
          />
          <DeleteRecordDialog {...workspace.removal.dialog} />
        </>
      }
      table={
        <SaleBookingTable
          {...workspace.tableProps}
          onDelete={workspace.removal.request}
          onDispatch={workspace.startDispatch}
          onEdit={workspace.openEdit}
          onNewBlock={workspace.openForm}
        />
      }
      workspace={workspace}
    />
  );
}
