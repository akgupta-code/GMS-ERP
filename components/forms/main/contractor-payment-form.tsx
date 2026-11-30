"use client";

import { format } from "date-fns";
import { type ChangeEvent, type FormEvent, useCallback, useState } from "react";
import { DatePicker } from "@/components/forms/fields/date-picker";
import { Button } from "@/components/ui/button";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { createRecordId } from "@/lib/factory/create-record-id";
import type { ContractorPayment } from "@/types/contractor";

interface ContractorPaymentFormProps {
  onCancel: () => void;
  onSave: (payment: ContractorPayment) => void;
  payment?: ContractorPayment;
  startDate: string;
}

export function ContractorPaymentForm({
  onCancel,
  onSave,
  payment,
  startDate,
}: ContractorPaymentFormProps) {
  const [date, setDate] = useState(payment?.date ?? format(new Date(), "yyyy-MM-dd"));
  const [amount, setAmount] = useState(payment?.amount ?? "");
  const [notes, setNotes] = useState(payment?.notes ?? "");
  const updateDate = useCallback((value: string) => setDate(value), []);
  const updateAmount = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => setAmount(event.target.value),
    []
  );
  const updateNotes = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => setNotes(event.target.value),
    []
  );

  const submit = useCallback(
    (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      onSave({ amount, date, id: payment?.id ?? createRecordId(), notes });
    },
    [amount, date, notes, onSave, payment?.id]
  );

  return (
    <form className="flex min-h-0 flex-1 flex-col" onSubmit={submit}>
      <div className="min-h-0 flex-1 overflow-y-auto p-5">
        <FieldGroup>
          <Field>
            <FieldLabel htmlFor="contractor-payment-date">Payment date</FieldLabel>
            <DatePicker
              id="contractor-payment-date"
              max={format(new Date(), "yyyy-MM-dd")}
              min={startDate}
              onChange={updateDate}
              required
              value={date}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="contractor-payment-amount">Amount (₹)</FieldLabel>
            <Input
              id="contractor-payment-amount"
              inputMode="decimal"
              min="0.01"
              onChange={updateAmount}
              required
              step="0.01"
              type="number"
              value={amount}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="contractor-payment-notes">Notes (optional)</FieldLabel>
            <Input id="contractor-payment-notes" onChange={updateNotes} value={notes} />
          </Field>
        </FieldGroup>
      </div>
      <div className="erp-sheet-form-footer flex shrink-0 justify-end gap-2 border-t bg-card p-5">
        <Button onClick={onCancel} type="button" variant="outline">
          Cancel
        </Button>
        <Button type="submit">{payment ? "Save changes" : "Save payment"}</Button>
      </div>
    </form>
  );
}
