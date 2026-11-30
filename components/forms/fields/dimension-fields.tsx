import { OperationInput } from "@/components/forms/fields/operation-input";
import { FieldGroup } from "@/components/ui/field";
import type { OperationField } from "@/lib/factory/factory-operations";

interface DimensionFieldsProps {
  className: string;
  fieldKeyPrefix?: string;
  fields: OperationField[];
  onChange: (key: string, value: string) => void;
  values: Record<string, string>;
}

export function DimensionFields({
  className,
  fieldKeyPrefix,
  fields,
  onChange,
  values,
}: DimensionFieldsProps) {
  return (
    <FieldGroup className={className}>
      {fields.map((field) => (
        <OperationInput
          field={
            fieldKeyPrefix === undefined
              ? field
              : { ...field, key: `${fieldKeyPrefix}::${field.key}` }
          }
          key={field.key}
          onChange={onChange}
          value={values[field.key] ?? ""}
        />
      ))}
    </FieldGroup>
  );
}
