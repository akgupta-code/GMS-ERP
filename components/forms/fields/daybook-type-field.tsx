"use client";

import { useCallback, useId } from "react";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import type { DaybookType } from "@/types/daybook";

interface DaybookTypeFieldProps {
  /** A refusal for the type, shown until a type is picked. */
  error?: string;
  /** The form context could not be read; offers a retry while no types are known. */
  failed: boolean;
  onChange: (typeKey: string) => void;
  onRetry: () => void;
  /** The active types in order, or `undefined` while they load. */
  types: DaybookType[] | undefined;
  value: string;
}

/** The entry types as a dropdown, showing the picked type's label. */
export function DaybookTypeField({
  error,
  failed,
  onChange,
  onRetry,
  types,
  value,
}: DaybookTypeFieldProps) {
  const id = useId();
  const chooseType = useCallback(
    (next: string | null) => {
      if (next !== null) onChange(next);
    },
    [onChange]
  );

  if (types === undefined) {
    return (
      <Field>
        <FieldLabel htmlFor={id}>Type</FieldLabel>
        {failed ? (
          <Button className="w-fit" id={id} onClick={onRetry} type="button" variant="outline">
            Try again
          </Button>
        ) : (
          <Skeleton className="h-8 w-full" />
        )}
      </Field>
    );
  }

  const options = types.map((type) => ({ label: type.label, value: type.key }));

  return (
    <Field data-invalid={error !== undefined}>
      <FieldLabel htmlFor={id}>Type</FieldLabel>
      <Select items={options} onValueChange={chooseType} value={value || null}>
        <SelectTrigger aria-invalid={error !== undefined} className="w-full" id={id}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent alignItemWithTrigger={false} className="erp-mobile-options">
          <SelectGroup>
            {options.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
      {error ? <FieldError role="alert">{error}</FieldError> : null}
    </Field>
  );
}
