"use client";

import { ArrowLeftIcon, TruckIcon } from "lucide-react";
import { useMemo } from "react";
import { DraftCancelButton } from "@/components/forms/fields/draft-cancel-button";
import { OperationInput } from "@/components/forms/fields/operation-input";
import { RecoverableForm } from "@/components/forms/parts/recoverable-form";
import { SaleBookingSummary } from "@/components/forms/parts/sale-booking-summary";
import { BookingLotTotalsTable } from "@/components/tables/booking-lot-totals-table";
import { BookingMeasurementEditTable } from "@/components/tables/booking-measurement-edit-table";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useDispatchForm } from "@/hooks/use-dispatch-form";
import { formatFactoryCode } from "@/lib/factory/factory-codes";
import { createFactoryFormContext } from "@/lib/factory/form-context";
import { bookingCustomerName } from "@/lib/sales/sale-customers";
import type { DispatchFormInput } from "@/types/factory-form";
import type { FactoryFormContext } from "@/types/factory-form-context";
import type { SaleBooking } from "@/types/sale-booking";

interface DispatchFormProps extends Omit<DispatchFormInput, "booking" | "context"> {
  /** The booking being dispatched. Absent while its read is on the way; the form fills in when it lands. */
  booking?: SaleBooking;
  /** The small read's rows: the booking's own lots. Absent while the read is on the way. */
  context?: FactoryFormContext;
  /** The booking code the route names, shown while the booking is still on the way. */
  reference?: string;
}

export function DispatchForm(props: DispatchFormProps) {
  const { booking, customers, onCancel, reference } = props;
  const context = useMemo(() => props.context ?? createFactoryFormContext(), [props.context]);
  const {
    bookingDraft,
    confirmed,
    date,
    error,
    loadDraft,
    role,
    selectedIds,
    selectSlabs,
    setConfirmed,
    submit,
    submitting,
    updateValue,
  } = useDispatchForm({ booking, onSave: props.onSave });
  const { records } = context;
  const code = booking?.id ?? reference;
  return (
    <div className="erp-preview-form mx-auto flex w-full max-w-6xl flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Button
            aria-label="Back to dispatches"
            onClick={onCancel}
            size="icon-sm"
            type="button"
            variant="ghost"
          >
            <ArrowLeftIcon />
          </Button>
          <h1 className="font-heading font-semibold text-3xl tracking-tight">Dispatch booking</h1>
        </div>
        <code
          aria-atomic="true"
          aria-live="polite"
          className="font-medium font-mono text-sm"
          id="factory-reference-summary"
        >
          {code ? formatFactoryCode(code) : "—"}
        </code>
      </div>
      <RecoverableForm
        className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_260px]"
        onSubmit={submit}
      >
        <FieldGroup>
          <FieldSet aria-label="Dispatch details">
            <FieldGroup className="grid gap-5 sm:grid-cols-2">
              <Field data-disabled>
                <div className="flex min-h-6 flex-wrap items-center justify-between gap-2">
                  <FieldLabel htmlFor="factory-dispatch-customer">Customer</FieldLabel>
                </div>
                <Input
                  disabled
                  id="factory-dispatch-customer"
                  value={booking ? bookingCustomerName(booking.draft, customers) : ""}
                />
              </Field>
              {role === "admin" && (
                <OperationInput
                  field={{ key: "dispatched", label: "Dispatch date", type: "date" }}
                  onChange={updateValue}
                  value={date}
                />
              )}
            </FieldGroup>
          </FieldSet>
          <FieldSet>
            <FieldLegend>Lots</FieldLegend>
            <BookingLotTotalsTable
              draft={loadDraft}
              records={records}
              showPricing={role === "admin"}
            />
          </FieldSet>
          <FieldSet>
            <FieldLegend>{`Select slabs for this dispatch · ${selectedIds.length} of ${bookingDraft.selectedIds.length}`}</FieldLegend>
            <div className="max-h-96 overflow-auto border bg-card">
              <BookingMeasurementEditTable
                draft={{ ...bookingDraft, selectedIds }}
                onSelectionChange={selectSlabs}
                unit="in"
              />
            </div>
          </FieldSet>
          <Field orientation="horizontal">
            <Checkbox
              checked={confirmed}
              id="factory-dispatch-confirmation"
              onCheckedChange={setConfirmed}
            />
            <FieldLabel htmlFor="factory-dispatch-confirmation">
              These selected slabs have been collected at the agreed measurements and rates. Only
              this load becomes a sale; the remaining slabs stay reserved.
            </FieldLabel>
          </Field>
          {error !== null && <FieldError role="alert">{error}</FieldError>}
          <div className="erp-form-footer flex flex-wrap justify-end gap-2">
            <div className="erp-form-actions flex items-center gap-2">
              <DraftCancelButton onCancel={onCancel} />
              <Button
                disabled={Boolean(booking?.pendingChange || booking?.pendingDispatch) || submitting}
                type="submit"
              >
                <TruckIcon data-icon="inline-start" />
                {role === "admin" ? "Mark as dispatched" : "Request dispatch"}
              </Button>
            </div>
          </div>
        </FieldGroup>
        <SaleBookingSummary draft={loadDraft} records={records} role={role} />
      </RecoverableForm>
    </div>
  );
}
