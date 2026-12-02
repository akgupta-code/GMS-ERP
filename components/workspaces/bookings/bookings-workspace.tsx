"use client";

import type { ReactNode } from "react";
import { DispatchForm } from "@/components/forms/main/dispatch-form";
import { SaleBookingForm } from "@/components/forms/main/sale-booking-form";
import { FormContextError } from "@/components/forms/parts/form-context-state";
import { PendingBookingForm } from "@/components/forms/parts/pending-booking-form";
import { DeleteRecordDialog } from "@/components/modals/delete-record-dialog";
import { SaleBookingCustomerDialog } from "@/components/modals/sale-booking-customer-dialog";
import { SaleBookingDetailsSheet } from "@/components/sheets/sale-booking-details-sheet";
import { SaleBookingTable } from "@/components/tables/sale-booking-table";
import { FactoryRecordWorkspace } from "@/components/workspaces/shared/factory-record-workspace";
import { useBookingsWorkspace } from "@/hooks/use-bookings-workspace";
import { errorMessage } from "@/utils/error-message";

interface BookingsWorkspaceProps {
  /** Inventory route the form returns to when a new booking is abandoned. */
  lotsPath?: string;
}

export function BookingsWorkspace({ lotsPath }: BookingsWorkspaceProps) {
  const workspace = useBookingsWorkspace({ lotsPath });
  const { editor, entryForm, form } = workspace;
  // A route entry's form gathers its checks while the workspace paints this shell, so a link that
  // opens a form never shows the table first.
  const shell = editor ?? entryForm;
  const dispatch = shell?.dispatch === true;
  const formFailed = editor !== null && form.context === undefined && form.error !== null;
  let formBody: ReactNode;
  if (formFailed) {
    formBody = (
      <FormContextError
        backLabel={
          editor?.bookingId || editor?.dispatch ? "Back to sale bookings" : "Back to lot inventory"
        }
        message={errorMessage(form.error, "The booking form could not be loaded.")}
        onCancel={workspace.cancelForm}
      />
    );
  } else if (dispatch) {
    formBody =
      editor === null || form.context === undefined || form.booking === null ? (
        <PendingBookingForm
          backLabel="Back to dispatches"
          heading="Dispatch booking"
          onCancel={workspace.cancelForm}
          reference={shell?.bookingId}
        />
      ) : (
        <DispatchForm
          booking={form.booking}
          context={form.context}
          customers={workspace.customerRecords}
          key={workspace.formKey}
          onCancel={workspace.cancelForm}
          onSave={workspace.saveDispatch}
        />
      );
  } else if (editor !== null && (form.context !== undefined || workspace.awaitingCreateContext)) {
    formBody = (
      <SaleBookingForm
        context={form.context}
        customers={workspace.customerRecords}
        hasDispatches={Boolean(form.booking?.dispatches.length)}
        initialCustomerId={editor.customerId}
        initialDraft={form.booking?.draft}
        initialLotId={editor.lotId}
        key={workspace.formKey}
        loadingLotCodes={form.loadingLotCodes}
        onCancel={workspace.cancelForm}
        onLotsChange={form.onLotsChange}
        onSave={workspace.saveBooking}
        reservedSlabIds={form.reservedSlabIds}
      />
    );
  } else {
    // A recovered create, an edit whose read has not answered, or a route entry its checks: the
    // stored draft is rebased from the read.
    formBody = (
      <PendingBookingForm
        backLabel={shell?.bookingId ? "Back to sale bookings" : "Back to lot inventory"}
        heading={shell?.bookingId ? "Edit sale booking" : "Start measurement"}
        onCancel={workspace.cancelForm}
        reference={shell?.bookingId}
      />
    );
  }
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
      form={formBody}
      overlays={
        <>
          <SaleBookingCustomerDialog
            customers={workspace.customerRecords}
            onContinue={workspace.continueBooking}
            onOpenChange={workspace.setCustomerOpen}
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
