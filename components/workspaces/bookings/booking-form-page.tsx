"use client";

import { useParams } from "next/navigation";
import { DispatchForm } from "@/components/forms/main/dispatch-form";
import { SaleBookingForm } from "@/components/forms/main/sale-booking-form";
import { FormContextError } from "@/components/forms/parts/form-context-state";
import { PendingBookingForm } from "@/components/forms/parts/pending-booking-form";
import { FactoryFormShell } from "@/components/shell/factory-form-shell";
import { type BookingFormRouteOptions, useBookingFormRoute } from "@/hooks/use-booking-form-route";
import { errorMessage } from "@/utils/error-message";
import { decodeFormRouteId } from "@/utils/form-route";

type BookingFormPageState = ReturnType<typeof useBookingFormRoute>;

interface BookingFormBodyProps {
  bookingCode: string | undefined;
  mode: BookingFormRouteOptions["mode"];
  page: BookingFormPageState;
}

/** The form a booking route paints: the create, the edit or the dispatch, or the pending shell. */
function BookingFormBody({ bookingCode, mode, page }: BookingFormBodyProps) {
  const { editor, form } = page;
  const shell = editor ?? (bookingCode === undefined ? null : { bookingId: bookingCode });
  const dispatch = mode === "dispatch";
  if (editor !== null && form.context === undefined && form.error !== null) {
    return (
      <FormContextError
        backLabel={
          editor.bookingId || editor.dispatch ? "Back to sale bookings" : "Back to lot inventory"
        }
        message={errorMessage(form.error, "The booking form could not be loaded.")}
        onCancel={page.cancelForm}
      />
    );
  }
  if (dispatch) {
    return editor === null || form.context === undefined || form.booking === null ? (
      <PendingBookingForm
        backLabel="Back to dispatches"
        heading="Dispatch booking"
        onCancel={page.cancelForm}
        reference={shell?.bookingId}
      />
    ) : (
      <DispatchForm
        booking={form.booking}
        context={form.context}
        customers={page.customerRecords}
        key={page.formKey}
        onCancel={page.cancelForm}
        onSave={page.saveDispatch}
      />
    );
  }
  if (editor !== null && (form.context !== undefined || page.awaitingCreateContext)) {
    return (
      <SaleBookingForm
        context={form.context}
        customers={page.customerRecords}
        hasDispatches={Boolean(form.booking?.dispatches.length)}
        initialCustomerId={editor.customerId}
        initialDraft={form.booking?.draft}
        initialLotId={editor.lotId}
        key={page.formKey}
        loadingLotCodes={form.loadingLotCodes}
        onCancel={page.cancelForm}
        onLotsChange={form.onLotsChange}
        onSave={page.saveBooking}
        reservedSlabIds={form.reservedSlabIds}
      />
    );
  }
  // A recovered create, an edit whose read has not answered, or a start still being checked: the
  // stored draft is rebased from the read.
  return (
    <PendingBookingForm
      backLabel={shell?.bookingId ? "Back to sale bookings" : "Back to lot inventory"}
      heading={shell?.bookingId ? "Edit sale booking" : "Start measurement"}
      onCancel={page.cancelForm}
      reference={shell?.bookingId}
    />
  );
}

interface BookingFormPageProps {
  mode: BookingFormRouteOptions["mode"];
}

/** The booking create, edit and dispatch routes: the route checks, reads, saves and returns. */
export function BookingFormPage({ mode }: BookingFormPageProps) {
  const { id } = useParams<{ id?: string }>();
  const bookingCode = mode === "new" || id === undefined ? undefined : decodeFormRouteId(id);
  const page = useBookingFormRoute({ bookingCode, mode });
  return (
    <FactoryFormShell
      draftKey={page.draftKey}
      draftProps={page.draftProps}
      draftWorkspaceProps={page.draftWorkspaceProps}
      view="form"
    >
      <BookingFormBody bookingCode={bookingCode} mode={mode} page={page} />
    </FactoryFormShell>
  );
}
