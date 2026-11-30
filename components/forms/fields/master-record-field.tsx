"use client";

import { PlusIcon } from "lucide-react";
import { type ChangeEvent, useCallback } from "react";
import { useMasterData } from "@/components/providers/master-data-provider";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  type MasterCategory,
  type MasterData,
  type MasterField,
  type MasterRecord,
  masterConfig,
} from "@/lib/masters/master-data";
import type { MasterFormInput } from "@/types/master-form";

interface FieldOption {
  label: string;
  value: string;
}

function isNumericField(field: MasterField): boolean {
  return field.type === "number" || field.type === "integer" || field.type === "year";
}

function getFieldStep(field: MasterField): string | undefined {
  if (field.type === "number") {
    return "0.01";
  }
  if (field.type) {
    return "1";
  }
  return undefined;
}

function getFieldInputMode(field: MasterField): "decimal" | "numeric" | undefined {
  if (!isNumericField(field)) {
    return;
  }
  return field.type === "number" ? "decimal" : "numeric";
}

function getFieldMin(field: MasterField): number | undefined {
  if (field.min !== undefined) {
    return field.min;
  }
  if (field.type === "number") {
    return 0;
  }
  return undefined;
}

function getFieldOptions(field: MasterField, data: MasterData): FieldOption[] | undefined {
  if (field.source) {
    return data[field.source].map((item) => ({ label: item.values.name, value: item.id }));
  }
  return field.options?.map((option) => ({ label: option, value: option }));
}

function hasFixedOption(field: MasterField, value: string): boolean {
  return field.options?.length === 1 && field.options[0] === value;
}

function isFieldDisabled(
  field: MasterField,
  options: FieldOption[] | undefined,
  locked: boolean,
  fixed: boolean,
  value: string
): boolean {
  return locked || fixed || hasFixedOption(field, value) || options?.length === 0;
}

function canCreateDependency(
  field: MasterField,
  locked: boolean,
  fixed: boolean,
  onCreateDependency: MasterFormInput["onCreateDependency"]
): boolean {
  return Boolean(field.source && onCreateDependency && !(locked || fixed));
}

function getEmptyOptionsDescription(field: MasterField, canCreate: boolean): string {
  return canCreate
    ? `Create a ${field.label.toLowerCase()} to continue.`
    : `Add a ${field.label.toLowerCase()} in Master data first.`;
}

function getDependencyLabel(field: MasterField): string {
  return field.source ? masterConfig[field.source].singular : "";
}

interface MasterRecordFieldProps {
  category: MasterCategory;
  field: MasterField;
  fixed: boolean;
  locked: boolean;
  onChange: (key: string, value: string) => void;
  onCreateDependency?: MasterFormInput["onCreateDependency"];
  value: string;
}

export function MasterRecordField({
  field,
  category,
  locked,
  fixed,
  onCreateDependency,
  value,
  onChange,
}: MasterRecordFieldProps) {
  const { data } = useMasterData();
  const id = `master-${category}-${field.key}`;
  const options = getFieldOptions(field, data);
  const disabled = isFieldDisabled(field, options, locked, fixed, value);
  const numeric = isNumericField(field);
  const step = getFieldStep(field);
  const min = getFieldMin(field);
  const dependencyCreationVisible = canCreateDependency(field, locked, fixed, onCreateDependency);
  const select = useCallback(
    (next: string | null) => onChange(field.key, next ?? ""),
    [field.key, onChange]
  );
  const input = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => onChange(field.key, event.target.value),
    [field.key, onChange]
  );
  const created = useCallback(
    (record: MasterRecord) => onChange(field.key, record.id),
    [field.key, onChange]
  );
  const createDependency = useCallback(() => {
    if (field.source) {
      onCreateDependency?.(field.source, created);
    }
  }, [created, field.source, onCreateDependency]);
  return (
    <Field data-disabled={disabled}>
      <div className="flex min-h-6 flex-wrap items-center justify-between gap-2">
        <FieldLabel htmlFor={id}>{field.label}</FieldLabel>
        {dependencyCreationVisible ? (
          <Button
            aria-haspopup="dialog"
            onClick={createDependency}
            size="xs"
            type="button"
            variant="ghost"
          >
            <PlusIcon data-icon="inline-start" />
            New {getDependencyLabel(field)}
          </Button>
        ) : null}
      </div>
      {options ? (
        <Select
          disabled={disabled}
          items={options}
          onValueChange={select}
          required={!field.optional}
          value={value || null}
        >
          <SelectTrigger className="w-full" id={id}>
            <SelectValue placeholder={`Select ${field.label.toLowerCase()}…`} />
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
      ) : (
        <Input
          disabled={disabled}
          id={id}
          inputMode={getFieldInputMode(field)}
          max={field.max}
          maxLength={numeric ? undefined : 100}
          min={min}
          onChange={input}
          required={!field.optional}
          step={step}
          type={numeric ? "number" : "text"}
          value={value}
        />
      )}
      {field.description ? <FieldDescription>{field.description}</FieldDescription> : null}
      {options?.length === 0 ? (
        <FieldDescription>
          {getEmptyOptionsDescription(field, Boolean(onCreateDependency))}
        </FieldDescription>
      ) : null}
    </Field>
  );
}
