"use client";

import { useId } from "react";
import { Field, FieldLabel } from "@/components/ui/field";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { RecordTableSelectFilter } from "@/types/record-table";

interface RecordFilterFieldProps {
  filter: RecordTableSelectFilter;
  onValueChange: (value: string | null) => void;
  value: string;
}

export function RecordFilterField({ filter, onValueChange, value }: RecordFilterFieldProps) {
  const id = useId();
  return (
    <Field>
      <FieldLabel htmlFor={id}>{filter.label}</FieldLabel>
      <Select items={filter.items} onValueChange={onValueChange} value={value}>
        <SelectTrigger className="w-full" id={id}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent alignItemWithTrigger={false} className="erp-mobile-filter-options">
          <SelectGroup>
            {filter.items.map((item) => (
              <SelectItem key={item.value} value={item.value}>
                {item.label}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
    </Field>
  );
}
