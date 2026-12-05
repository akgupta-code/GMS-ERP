"use client";

import { useId } from "react";
import { DatePicker } from "@/components/forms/fields/date-picker";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";

interface EffectiveOnFieldProps {
  error: string | null;
  onChange: (value: string) => void;
  value: string;
}

/**
 * The "Effective on" date of a rate that differs from the amount in effect. It is required and
 * defaults to today, set by the form; the picker's own placeholder applies.
 */
export function EffectiveOnField({ error, onChange, value }: EffectiveOnFieldProps) {
  const id = useId();
  const errorId = `${id}-error`;
  return (
    <Field>
      <FieldLabel htmlFor={id}>Effective on</FieldLabel>
      <DatePicker
        aria-describedby={error ? errorId : undefined}
        aria-invalid={error ? true : undefined}
        id={id}
        onChange={onChange}
        required
        value={value}
      />
      {error ? (
        <FieldError id={errorId} role="alert">
          {error}
        </FieldError>
      ) : null}
    </Field>
  );
}
