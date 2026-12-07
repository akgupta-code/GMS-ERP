"use client";

import { useParams } from "next/navigation";
import { DispatchForm } from "@/components/forms/main/dispatch-form";
import { SaleBookingForm } from "@/components/forms/main/sale-booking-form";
import { FormContextError } from "@/components/forms/parts/form-context-state";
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

/** The form a booking route paints: the create, the edit or the dispatch, blank until its reads land. */
function BookingFormBody({ bookingCode, mode, page }: BookingFormBodyProps) {
  const { editor, form } = page;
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
  if (mode === "dispatch") {
    return (
      <DispatchForm
        booking={form.booking ?? undefined}
        context={form.context}
        customers={page.customerRecords}
        key={page.formKey}
        onCancel={page.cancelForm}
        onSave={page.saveDispatch}
        reference={bookingCode}
      />
    );
  }
  return (
    <SaleBookingForm
      context={form.context}
      customers={page.customerRecords}
      editing={mode === "edit"}
      hasDispatches={Boolean(form.booking?.dispatches.length)}
      initialCustomerId={form.initialCustomerId}
      initialDraft={form.booking?.draft}
      initialLotId={editor?.lotId}
      key={page.formKey}
      loadingLotCodes={form.loadingLotCodes}
      onCancel={page.cancelForm}
      onLotsChange={form.onLotsChange}
      onSave={page.saveBooking}
      reservedSlabIds={form.reservedSlabIds}
    />
  );
}

interface BookingFormPageProps {
  mode: BookingFormRouteOptions["mode"];
}

/**
 * The booking create, edit and dispatch routes: the route checks, reads, saves and returns. A plain
 * create paints at once; a lot-led create, an edit, a dispatch or a resumed draft is covered by the
 * loading overlay until its reads land.
 */
export function BookingFormPage({ mode }: BookingFormPageProps) {
  const { id } = useParams<{ id?: string }>();
  const bookingCode = mode === "new" || id === undefined ? undefined : decodeFormRouteId(id);
  const page = useBookingFormRoute({ bookingCode, mode });
  return (
    <FactoryFormShell
      draftKey={page.draftKey}
      draftProps={page.draftProps}
      draftWorkspaceProps={page.draftWorkspaceProps}
      loading={page.loading}
      view="form"
    >
      <BookingFormBody bookingCode={bookingCode} mode={mode} page={page} />
    </FactoryFormShell>
  );
}
