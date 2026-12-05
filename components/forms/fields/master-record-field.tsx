"use client";

import { PlusIcon } from "lucide-react";
import { type ChangeEvent, useCallback, useState } from "react";
import { MasterOptionSelect } from "@/components/forms/fields/master-option-select";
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
  type MasterField,
  type MasterRecord,
  masterConfig,
} from "@/lib/masters/master-data";
import type { MasterFormInput } from "@/types/master-form";
import type { MasterOptionKind } from "@/types/master-option";

interface FieldOption {
  label: string;
  value: string;
}

/** The option kind a master field's dependency is picked from, or null for a plain select. */
function dependencyKind(category: MasterCategory): MasterOptionKind | null {
  if (category === "quarries") return "quarry";
  if (category === "carriers") return "carrier";
  return null;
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

function getFieldOptions(field: MasterField): FieldOption[] | undefined {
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

function getDependencyLabel(field: MasterField): string {
  return field.source ? masterConfig[field.source].singular : "";
}

/** The accessibility attributes of a text input whose message is shown; none when it has none. */
function messageAria(invalid: boolean, describedBy: string | undefined) {
  return { "aria-describedby": describedBy, "aria-invalid": invalid || undefined };
}

interface MasterRecordFieldProps {
  category: MasterCategory;
  /** The id of the message that describes this input, when the input has one. */
  describedBy?: string;
  field: MasterField;
  fixed: boolean;
  /** Marks a text input invalid while its message shows. */
  invalid?: boolean;
  locked: boolean;
  /** Why the field is locked, shown under it only while it is locked. */
  lockedReason?: string;
  /** A picked row also reports its label, so a form can name the change in its review. */
  onChange: (key: string, value: string, label?: string) => void;
  onCreateDependency?: MasterFormInput["onCreateDependency"];
  /** The saved row's label for this source field, shown until the user picks another row. */
  selectedLabel?: string;
  value: string;
}

export function MasterRecordField({
  describedBy,
  field,
  category,
  invalid = false,
  locked,
  fixed,
  lockedReason,
  onCreateDependency,
  selectedLabel: savedLabel,
  value,
  onChange,
}: MasterRecordFieldProps) {
  const id = `master-${category}-${field.key}`;
  const source = field.source === undefined ? null : dependencyKind(field.source);
  const options = source === null ? getFieldOptions(field) : undefined;
  // A picked row names itself; the saved row's label covers an edit opened before any search.
  const [selectedLabel, setSelectedLabel] = useState<string | null>(savedLabel ?? null);
  const disabled = isFieldDisabled(field, options, locked, fixed, value);
  const numeric = isNumericField(field);
  const step = getFieldStep(field);
  const min = getFieldMin(field);
  const dependencyCreationVisible = canCreateDependency(field, locked, fixed, onCreateDependency);
  const select = useCallback(
    (next: string | null) => onChange(field.key, next ?? ""),
    [field.key, onChange]
  );
  const selectSource = useCallback(
    (next: string, label: string) => {
      setSelectedLabel(label);
      onChange(field.key, next, label);
    },
    [field.key, onChange]
  );
  const input = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => onChange(field.key, event.target.value),
    [field.key, onChange]
  );
  const created = useCallback(
    (record: MasterRecord) => {
      setSelectedLabel(record.values.name ?? null);
      onChange(field.key, record.id, record.values.name);
    },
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
      {source === null ? (
        options ? (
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
            {...messageAria(invalid, describedBy)}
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
        )
      ) : (
        <MasterOptionSelect
          disabled={disabled}
          id={id}
          kind={source}
          label={field.label}
          onChange={selectSource}
          selectedLabel={selectedLabel}
          value={value}
        />
      )}
      {field.description ? <FieldDescription>{field.description}</FieldDescription> : null}
      {locked && lockedReason ? <FieldDescription>{lockedReason}</FieldDescription> : null}
      {options?.length === 0 ? (
        <FieldDescription>
          {canCreateDependency(field, locked, fixed, onCreateDependency)
            ? `Create a ${field.label.toLowerCase()} to continue.`
            : `Add a ${field.label.toLowerCase()} in Master data first.`}
        </FieldDescription>
      ) : null}
    </Field>
  );
}
