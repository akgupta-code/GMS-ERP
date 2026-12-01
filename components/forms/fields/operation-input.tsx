"use client";

import {
  type ChangeEvent,
  type ComponentProps,
  Fragment,
  type ReactNode,
  useCallback,
  useState,
} from "react";
import { DatePicker, DateTimePicker } from "@/components/forms/fields/date-picker";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  InputGroupText,
} from "@/components/ui/input-group";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { formatFactoryCode } from "@/lib/factory/factory-codes";
import type { OperationField } from "@/lib/factory/factory-operations";

function selectOption(field: OperationField, value: string) {
  return { label: field.source ? formatFactoryCode(value) : value, value };
}

// Format untouched/blurred fields without repricing saved dimensions or rounding source bounds.
function getDisplayValue(value: string, editingValue: string | null, decimalPlaces?: number) {
  return decimalPlaces !== undefined &&
    editingValue !== value &&
    value.trim() &&
    Number.isFinite(Number(value))
    ? Number(value).toFixed(decimalPlaces)
    : value;
}

function getDescriptionIds(id: string, description?: string, unit?: string) {
  return (
    [description ? `${id}-description` : undefined, unit ? `${id}-unit` : undefined]
      .filter(Boolean)
      .join(" ") || undefined
  );
}

function isFieldRequired(field: OperationField, disabled: boolean) {
  return !(field.optional || disabled);
}

/** Free text is capped at 100 characters unless the field names its own limit. */
function getTextMaxLength(field: OperationField): number | undefined {
  return field.maxLength ?? (field.type ? undefined : 100);
}

/** A field that opts into capitals shows and stores its value uppercase; others pass through. */
function applyCase(uppercase: boolean | undefined, text: string): string {
  return uppercase ? text.toUpperCase() : text;
}

/**
 * Uppercasing can rewrite the value the caret sits in, and a controlled input then moves the caret
 * to the end. The caret keeps its distance from the end, measured on the rewritten value.
 */
function keepCaretFromEnd(input: HTMLInputElement, raw: string, next: string) {
  const caret = input.selectionStart;
  if (caret === null || raw === next) {
    return;
  }
  const distanceFromEnd = raw.length - caret;
  queueMicrotask(() => {
    if (input.isConnected) {
      const position = Math.max(0, next.length - distanceFromEnd);
      input.setSelectionRange(position, position);
    }
  });
}

/** The id a field's label points at; a source control the caller renders uses it too. */
export function getOperationFieldId(fieldKey: string): string {
  return `factory-${fieldKey}`;
}

function getInputMode(field: OperationField): "decimal" | "numeric" | undefined {
  if (field.type !== "number") {
    return;
  }
  return field.integer ? "numeric" : "decimal";
}

/**
 * The field's option control: the caller's own control for a remote source, the `Select` over the
 * field's options otherwise, and nothing for a free-text field.
 */
function OperationOptionControl({
  describedBy,
  disabled,
  field,
  id,
  onChange,
  optionItems,
  options,
  sourceControl,
  value,
}: {
  describedBy?: string;
  disabled: boolean;
  field: OperationField;
  id: string;
  onChange: (value: string | null) => void;
  /** The caller's own rows, which replace `field.options` and its groups. */
  optionItems?: { label: string; value: string }[];
  options: { label: string; value: string }[] | undefined;
  sourceControl?: ReactNode;
  value: string;
}) {
  if (sourceControl) {
    return <>{sourceControl}</>;
  }
  if (!options) {
    return null;
  }
  const groups = optionItems
    ? [{ label: "", options: optionItems }]
    : (field.optionGroups ?? [{ label: "", options: field.options ?? [] }])
        .filter((group) => group.options.length > 0)
        .map((group) => ({
          ...group,
          options: group.options.map((option) => selectOption(field, option)),
        }));
  return (
    <Select
      disabled={disabled || options.length === 0}
      items={options}
      onValueChange={onChange}
      required={!field.optional}
      value={value || null}
    >
      <SelectTrigger aria-describedby={describedBy} className="w-full" id={id}>
        <SelectValue placeholder="Select…" />
      </SelectTrigger>
      <SelectContent alignItemWithTrigger={false} className="erp-mobile-options">
        {groups.map((group, index) => (
          <Fragment key={group.label}>
            {index > 0 && <SelectSeparator />}
            <SelectGroup>
              {group.label ? <SelectLabel>{group.label}</SelectLabel> : null}
              {group.options.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectGroup>
          </Fragment>
        ))}
      </SelectContent>
    </Select>
  );
}

interface OperationValueControlProps {
  describedBy?: string;
  disabled: boolean;
  field: OperationField;
  id: string;
  inputProps: ComponentProps<typeof Input>;
  onChange: (value: string) => void;
  required: boolean;
  value: string;
}

/** The field's value control: a date picker for date-like fields, the text input otherwise. */
function OperationValueControl({
  describedBy,
  disabled,
  field,
  id,
  inputProps,
  onChange,
  required,
  value,
}: OperationValueControlProps) {
  if (field.type === "date") {
    return (
      <DatePicker
        aria-describedby={describedBy}
        disabled={disabled}
        id={id}
        onChange={onChange}
        required={required}
        value={value}
      />
    );
  }
  if (field.type === "datetime-local") {
    return (
      <DateTimePicker
        aria-describedby={describedBy}
        disabled={disabled}
        id={id}
        onChange={onChange}
        required={required}
        value={value}
      />
    );
  }
  return <Input {...inputProps} />;
}

interface OperationInputProps {
  /** Replaces the whole option/value control while keeping the label, description and layout. */
  control?: ReactNode;
  decimalPlaces?: number;
  disabled?: boolean;
  displayDecimalPlaces?: number;
  field: OperationField;
  hideLabel?: boolean;
  labelAction?: ReactNode;
  /** `label` is the chosen option's display text, so a caller can keep it beside the value. */
  onChange: (key: string, value: string, label?: string) => void;
  /** Replaces a source field's list while keeping its label, description and change contract. */
  sourceControl?: ReactNode;
  unit?: string;
  value: string;
}

export function OperationInput({
  control,
  field,
  value,
  onChange,
  unit,
  hideLabel = false,
  decimalPlaces,
  disabled,
  displayDecimalPlaces,
  labelAction,
  sourceControl,
}: OperationInputProps) {
  const [editingValue, setEditingValue] = useState<string | null>(null);
  const id = getOperationFieldId(field.key);
  const describedBy = getDescriptionIds(id, field.description, unit);
  // A field the caller searched itself carries its own rows; they win over its plain options.
  const options = field.optionItems ?? field.options?.map((option) => selectOption(field, option));
  const handleSelect = useCallback(
    (next: string | null) => {
      const selected = next ?? "";
      onChange(field.key, selected, options?.find((option) => option.value === selected)?.label);
    },
    [field.key, onChange, options]
  );
  const handleDateChange = useCallback(
    (next: string) => onChange(field.key, next),
    [field.key, onChange]
  );
  const handleInput = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      const raw = event.target.value;
      const next = applyCase(field.uppercase, raw);
      keepCaretFromEnd(event.target, raw, next);
      if (displayDecimalPlaces !== undefined) {
        setEditingValue(next);
      }
      onChange(field.key, next);
    },
    [displayDecimalPlaces, field.key, field.uppercase, onChange]
  );
  const roundInput = useCallback(() => {
    setEditingValue(null);
    if (decimalPlaces !== undefined && value.trim() && Number.isFinite(Number(value))) {
      onChange(field.key, Number(value).toFixed(decimalPlaces));
    }
  }, [decimalPlaces, field.key, onChange, value]);
  const displayValue = getDisplayValue(value, editingValue, displayDecimalPlaces);
  const noOptions = sourceControl ? false : options?.length === 0;
  const isDisabled = Boolean(disabled) || noOptions;
  const inputProps = {
    "aria-describedby": describedBy,
    autoCapitalize: field.uppercase ? "characters" : undefined,
    disabled: isDisabled,
    id,
    inputMode: getInputMode(field),
    maxLength: getTextMaxLength(field),
    min: field.key === "kerf" ? 0 : 0.001,
    onBlur: roundInput,
    onChange: handleInput,
    required: isFieldRequired(field, isDisabled),
    step: field.type === "number" ? "any" : undefined,
    type: field.type ?? "text",
    value: applyCase(field.uppercase, displayValue),
  };
  const hasPicker = field.type === "date" || field.type === "datetime-local";

  return (
    <Field data-disabled={isDisabled}>
      {labelAction || !hideLabel ? (
        <div className="flex min-h-6 flex-wrap items-center justify-between gap-2">
          <FieldLabel className={hideLabel ? "sr-only" : undefined} htmlFor={id}>
            {field.label}
          </FieldLabel>
          {labelAction}
        </div>
      ) : (
        <FieldLabel className={hideLabel ? "sr-only" : undefined} htmlFor={id}>
          {field.label}
        </FieldLabel>
      )}
      {control ? null : (
        <OperationOptionControl
          describedBy={describedBy}
          disabled={Boolean(disabled)}
          field={field}
          id={id}
          onChange={handleSelect}
          optionItems={field.optionItems}
          options={options}
          sourceControl={sourceControl}
          value={value}
        />
      )}
      {control ?? (
        <>
          {!options && Boolean(unit) && !hasPicker && (
            <InputGroup>
              <InputGroupInput {...inputProps} />
              <InputGroupAddon align="inline-end">
                <InputGroupText id={`${id}-unit`}>{unit}</InputGroupText>
              </InputGroupAddon>
            </InputGroup>
          )}
          {hasPicker || !(options || unit) ? (
            <OperationValueControl
              describedBy={describedBy}
              disabled={isDisabled}
              field={field}
              id={id}
              inputProps={inputProps}
              onChange={handleDateChange}
              required={isFieldRequired(field, isDisabled)}
              value={value}
            />
          ) : null}
        </>
      )}
      {Boolean(field.description) && (
        <FieldDescription id={`${id}-description`}>{field.description}</FieldDescription>
      )}
      {field.source !== undefined && options?.length === 0 && !sourceControl && (
        <FieldDescription>
          No eligible source records. Complete the previous factory stage first.
        </FieldDescription>
      )}
    </Field>
  );
}
