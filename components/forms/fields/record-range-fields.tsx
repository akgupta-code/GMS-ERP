"use client";

import { type ChangeEvent, useCallback, useId } from "react";
import { DatePicker } from "@/components/forms/fields/date-picker";
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import type { TableFilters } from "@/types/record-table";

interface RecordRangeFieldsProps {
  filters: TableFilters;
  label: string;
  maxKey: "to" | "lengthMax" | "heightMax";
  minKey: "from" | "lengthMin" | "heightMin";
  onChange: (filters: TableFilters) => void;
  type: "date" | "number";
}

export function RecordRangeFields({
  filters,
  label,
  maxKey,
  minKey,
  onChange,
  type,
}: RecordRangeFieldsProps) {
  const id = useId();
  const min = filters[minKey] ?? "";
  const max = filters[maxKey] ?? "";
  const reversed = Boolean(min && max && (type === "date" ? min > max : Number(min) > Number(max)));
  const changeMin = useCallback(
    (value: string) => {
      onChange({ ...filters, [minKey]: value, page: 1 });
    },
    [filters, minKey, onChange]
  );
  const changeMax = useCallback(
    (value: string) => {
      onChange({ ...filters, [maxKey]: value, page: 1 });
    },
    [filters, maxKey, onChange]
  );
  const changeMinInput = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => changeMin(event.target.value),
    [changeMin]
  );
  const changeMaxInput = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => changeMax(event.target.value),
    [changeMax]
  );
  return (
    <FieldSet className="gap-3">
      <FieldLegend variant="label">{label}</FieldLegend>
      <FieldGroup className="grid grid-cols-2 gap-3">
        <Field className="min-w-0">
          <FieldLabel htmlFor={`${id}-min`}>{type === "date" ? "From" : "Min"}</FieldLabel>
          {type === "date" ? (
            <DatePicker className="min-w-0" id={`${id}-min`} onChange={changeMin} value={min} />
          ) : (
            <Input
              className="min-w-0"
              id={`${id}-min`}
              inputMode="decimal"
              min={0}
              onChange={changeMinInput}
              step="any"
              type="number"
              value={min}
            />
          )}
        </Field>
        <Field className="min-w-0" data-invalid={reversed}>
          <FieldLabel htmlFor={`${id}-max`}>{type === "date" ? "To" : "Max"}</FieldLabel>
          {type === "date" ? (
            <DatePicker
              aria-describedby={reversed ? `${id}-error` : undefined}
              aria-invalid={reversed}
              className="min-w-0"
              id={`${id}-max`}
              min={min || undefined}
              onChange={changeMax}
              value={max}
            />
          ) : (
            <Input
              aria-describedby={reversed ? `${id}-error` : undefined}
              aria-invalid={reversed}
              className="min-w-0"
              id={`${id}-max`}
              inputMode="decimal"
              min={0}
              onChange={changeMaxInput}
              step="any"
              type="number"
              value={max}
            />
          )}
        </Field>
      </FieldGroup>
      {reversed ? (
        <FieldError id={`${id}-error`}>
          {type === "date"
            ? "Choose a To date on or after the From date."
            : "Enter a maximum greater than or equal to the minimum."}
        </FieldError>
      ) : null}
    </FieldSet>
  );
}
