"use client";

import { type ChangeEvent, type FormEvent, useCallback, useState } from "react";
import { DatePicker } from "@/components/forms/fields/date-picker";
import { Button } from "@/components/ui/button";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";

interface ContractorRateFormProps {
  onCancel?: () => void;
  onSave: (rate: string, effectiveOn: string) => boolean | Promise<boolean>;
  startDate: string;
}
export function ContractorRateForm({ onCancel, onSave, startDate }: ContractorRateFormProps) {
  const [rate, setRate] = useState("");
  const [effectiveOn, setEffectiveOn] = useState("");
  const updateRate = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => setRate(event.target.value),
    []
  );
  const updateEffectiveOn = useCallback((value: string) => setEffectiveOn(value), []);
  const submit = useCallback(
    async (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      if (await onSave(rate, effectiveOn)) {
        setRate("");
        setEffectiveOn("");
      }
    },
    [effectiveOn, onSave, rate]
  );
  return (
    <form className="mt-5 flex flex-col gap-4 border bg-card p-5" onSubmit={submit}>
      <h3 className="font-heading font-semibold text-base">Add rate</h3>
      <FieldGroup className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field>
          <FieldLabel htmlFor="contractor-rate-date">Effective on</FieldLabel>
          <DatePicker
            id="contractor-rate-date"
            min={startDate}
            onChange={updateEffectiveOn}
            required
            value={effectiveOn}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="contractor-rate-value">Rate (₹ / sq. ft.)</FieldLabel>
          <Input
            id="contractor-rate-value"
            inputMode="decimal"
            min="0.01"
            onChange={updateRate}
            required
            step="0.01"
            type="number"
            value={rate}
          />
        </Field>
      </FieldGroup>
      <div className="flex justify-end gap-2">
        {onCancel ? (
          <Button onClick={onCancel} type="button" variant="outline">
            Cancel
          </Button>
        ) : null}
        <Button type="submit">Add rate</Button>
      </div>
    </form>
  );
}
