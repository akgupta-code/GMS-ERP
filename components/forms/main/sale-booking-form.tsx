"use client";

import { ArrowLeftIcon, CheckIcon } from "lucide-react";
import { useCallback, useContext, useMemo } from "react";
import { BookingLotSelect } from "@/components/forms/fields/booking-lot-select";
import { BookingMeasurementFields } from "@/components/forms/fields/booking-measurement-fields";
import { DraftCancelButton } from "@/components/forms/fields/draft-cancel-button";
import { NotesField } from "@/components/forms/fields/notes-field";
import { OperationInput } from "@/components/forms/fields/operation-input";
import { RecoverableForm } from "@/components/forms/parts/recoverable-form";
import { SaleBookingPricing } from "@/components/forms/parts/sale-booking-pricing";
import { SaleBookingSummary } from "@/components/forms/parts/sale-booking-summary";
import { SaleBookingCustomerDialog } from "@/components/modals/sale-booking-customer-dialog";
import { FormDraftContext } from "@/components/providers/form-draft-provider";
import { Button } from "@/components/ui/button";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldSet,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useSaleBookingForm } from "@/hooks/use-sale-booking-form";
import { formatFactoryCode } from "@/lib/factory/factory-codes";
import { createFactoryFormContext } from "@/lib/factory/form-context";
import { draftText } from "@/lib/factory/write-payloads";
import { bookingCustomerName } from "@/lib/sales/sale-customers";
import type { SaleBookingFormInput } from "@/types/factory-form";
import type { FactoryFormContext } from "@/types/factory-form-context";

interface SaleBookingFormProps extends Omit<SaleBookingFormInput, "context" | "records"> {
  /**
   * The small read's rows: the draft's lots and their member slabs. Absent while the route's read is
   * still on the way; the form paints and takes the read's reference and rows when they land.
   */
  context?: FactoryFormContext;
  /** Whether the form edits a saved booking. Set by the route, so a loading edit still reads as one. */
  editing: boolean;
}

export function SaleBookingForm(props: SaleBookingFormProps) {
  const { customers, editing, hasDispatches, loadingLotCodes, onCancel } = props;
  const context = useMemo(() => props.context ?? createFactoryFormContext(), [props.context]);
  const {
    draft,
    error,
    role,
    submit,
    submitting,
    unit,
    update,
    updateCustomer,
    updateLots,
    updateNotes,
    updateValue,
  } = useSaleBookingForm({
    ...props,
    awaitingContext: props.context === undefined,
    context,
  });
  const { records } = context;
  const recovery = useContext(FormDraftContext);
  const requestCancel = recovery?.requestCancel ?? onCancel;
  const closeCustomerDialog = useCallback(
    (open: boolean) => {
      if (!open) requestCancel();
    },
    [requestCancel]
  );
  let saveLabel = editing ? "Save changes" : "Save sale booking";
  if (editing && role !== "admin") saveLabel = "Request approval";
  // The customer is picked once the context has landed; while it loads the form paints blank.
  const loading = props.context === undefined;
  if (!(loading || draft.customerId || recovery?.interruption)) {
    return (
      <>
        {recovery?.messages}
        <SaleBookingCustomerDialog
          backDismissible={false}
          customers={customers}
          onContinue={updateCustomer}
          onOpenChange={closeCustomerDialog}
          open
        />
      </>
    );
  }
  return (
    <div className="erp-preview-form mx-auto flex w-full max-w-6xl flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Button
            aria-label={editing ? "Back to sale bookings" : "Back to lot inventory"}
            onClick={onCancel}
            size="icon-sm"
            type="button"
            variant="ghost"
          >
            <ArrowLeftIcon />
          </Button>
          <h1 className="font-heading font-semibold text-3xl tracking-tight">
            {editing ? "Edit sale booking" : "Start measurement"}
          </h1>
        </div>
        <code
          aria-atomic="true"
          aria-live="polite"
          className="font-medium font-mono text-sm"
          id="factory-reference-summary"
        >
          {formatFactoryCode(draft.id) || "—"}
        </code>
      </div>
      <RecoverableForm
        className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_260px]"
        onSubmit={submit}
      >
        <FieldGroup>
          <FieldSet aria-label="Sale booking">
            <FieldGroup className="grid gap-5 sm:grid-cols-2">
              <Field data-disabled>
                <div className="flex min-h-6 items-center">
                  <FieldLabel htmlFor="factory-booking-customer">Customer</FieldLabel>
                </div>
                <Input
                  disabled
                  id="factory-booking-customer"
                  value={bookingCustomerName(draft, customers)}
                />
              </Field>
              <OperationInput
                disabled={hasDispatches}
                field={{ key: "booked", label: "Booking date", type: "date" }}
                onChange={updateValue}
                value={draft.values.booked}
              />
            </FieldGroup>
            {hasDispatches === true && (
              <FieldDescription>
                Changes apply only to the remaining slabs. Completed dispatches and sale amounts
                stay unchanged.
              </FieldDescription>
            )}
          </FieldSet>
          <BookingLotSelect
            draft={draft}
            onChange={updateLots}
            records={records}
            reserved={props.reservedSlabIds}
          />
          <BookingMeasurementFields
            draft={draft}
            loadingLotIds={loadingLotCodes}
            onChange={update}
            onValueChange={updateValue}
            records={records}
            role={role}
            unit={unit}
          />
          <SaleBookingPricing
            draft={draft}
            onValueChange={updateValue}
            records={records}
            role={role}
          />
          <NotesField
            id="factory-notes"
            onChange={updateNotes}
            value={draftText(draft.values, "notes")}
          />
          {error !== null && <FieldError role="alert">{error}</FieldError>}
          <div className="erp-form-footer flex flex-wrap justify-end gap-2">
            <div className="erp-form-actions flex items-center gap-2">
              <DraftCancelButton onCancel={onCancel} />
              <Button disabled={submitting || draft.id.trim() === ""} type="submit">
                <CheckIcon data-icon="inline-start" />
                {saveLabel}
              </Button>
            </div>
          </div>
        </FieldGroup>
        <SaleBookingSummary draft={draft} records={records} role={role} />
      </RecoverableForm>
    </div>
  );
}
