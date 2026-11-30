import type { ReactNode } from "react";
import { ColorInputField } from "@/components/forms/fields/color-input-field";
import { DimensionFields } from "@/components/forms/fields/dimension-fields";
import { MasterOperationInput } from "@/components/forms/fields/master-operation-input";
import { getOperationFieldId } from "@/components/forms/fields/operation-input";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { SLAB_DIMENSION_DECIMAL_PLACES } from "@/constants/measurements";
import type { FactorySectionId } from "@/lib/factory/data";
import { formatFactoryCode } from "@/lib/factory/factory-codes";
import {
  type FactoryDraft,
  type FactoryRecords,
  getFieldOptions,
  getSawingTotals,
  type OperationField,
} from "@/lib/factory/factory-operations";
import type { MasterData } from "@/lib/masters/master-data";
import { pluralize } from "@/utils/pluralize";

/** What a caller's remote source control receives: the field, its value and its change handler. */
export interface OperationSourceInput {
  field: OperationField;
  /** The id the field's label points at, for the replacement control to carry. */
  id: string;
  onChange: (value: string) => void;
  value: string;
}

interface OperationFieldsProps {
  draft: FactoryDraft;
  editableFieldKey?: string;
  fields: OperationField[];
  initialDraft?: FactoryDraft;
  master: MasterData;
  onChange: (key: string, value: string, label?: string) => void;
  records: FactoryRecords;
  /**
   * Remote mode: returns a control for a source field (dressing "Block / dressed piece", sawing
   * "Dressed piece") in place of its `Select`. The field's label and description stay here; an
   * empty page's copy is the control's own `emptyText`. Return undefined to keep the `Select`.
   */
  renderSourceInput?: (input: OperationSourceInput) => ReactNode;
  section: FactorySectionId;
}

function getDressingOptionGroups(options: string[], records: FactoryRecords) {
  const blockIds = new Set(records.blocks.map((block) => block.id));
  return [
    { label: "Blocks", options: options.filter((option) => blockIds.has(option)) },
    { label: "Dressed pieces", options: options.filter((option) => !blockIds.has(option)) },
  ].filter((group) => group.options.length > 0);
}

function getInputField(
  field: OperationField,
  {
    draft,
    initialDraft,
    master,
    records,
    section,
  }: Pick<OperationFieldsProps, "draft" | "initialDraft" | "master" | "records" | "section">
): OperationField {
  const options = getFieldOptions(field, records, master);
  if (
    initialDraft &&
    field.source &&
    initialDraft.values[field.key] &&
    !options.includes(initialDraft.values[field.key])
  ) {
    options.push(initialDraft.values[field.key]);
  }
  return {
    ...field,
    description:
      section === "sawing" && field.key === "count"
        ? `Ideal output: ${pluralize(getSawingTotals(draft, records, master).ideal, "slab")}.`
        : field.description,
    label:
      section === "blocks" && field.key === "price" && draft.values.unit === "Lump sum"
        ? "Block price (₹)"
        : field.label,
    optional: field.key === "billedQuantity" ? false : field.optional,
    optionGroups:
      field.source === "dressing" ? getDressingOptionGroups(options, records) : field.optionGroups,
    options: field.source ? options : field.options,
  };
}

/** The caller's control for a source field, or undefined to keep the field's own `Select`. */
function getSourceControl(
  field: OperationField,
  inputField: OperationField,
  draft: FactoryDraft,
  onChange: (key: string, value: string, label?: string) => void,
  renderSourceInput?: (input: OperationSourceInput) => ReactNode
): ReactNode {
  if (!(field.source && renderSourceInput)) {
    return undefined;
  }
  return renderSourceInput({
    field: inputField,
    id: getOperationFieldId(field.key),
    onChange: (value) => onChange(field.key, value),
    value: draft.values[field.key] ?? "",
  });
}

export function OperationFields({
  draft,
  editableFieldKey,
  fields,
  initialDraft,
  master,
  onChange,
  records,
  renderSourceInput,
  section,
}: OperationFieldsProps) {
  const dimensionFields = fields.filter((field) =>
    ["length", "width", "height"].includes(field.key)
  );
  const hasBlockDimensions = dimensionFields.length === 3;
  const hasFixedDressingInput = section === "pieces" && Boolean(initialDraft);
  return (
    <>
      {fields
        .filter(
          (field) =>
            section !== "blocks" || field.key !== "billedQuantity" || draft.values.unit === "CBM"
        )
        .map((field) => {
          if (hasFixedDressingInput && field.key === "block") {
            return (
              <Field data-disabled key={field.key}>
                <div className="flex min-h-6 flex-wrap items-center justify-between gap-2">
                  <FieldLabel htmlFor="factory-block">{field.label}</FieldLabel>
                </div>
                <Input disabled id="factory-block" value={formatFactoryCode(draft.values.block)} />
              </Field>
            );
          }
          if (hasBlockDimensions && dimensionFields.includes(field)) {
            if (field.key !== "length") {
              return null;
            }
            return (
              <DimensionFields
                className="grid gap-5 sm:col-span-2 sm:grid-cols-3"
                fields={dimensionFields}
                key="dimensions"
                onChange={onChange}
                values={draft.values}
              />
            );
          }
          const inputField = getInputField(field, {
            draft,
            initialDraft,
            master,
            records,
            section,
          });
          const sourceControl = getSourceControl(
            field,
            inputField,
            draft,
            onChange,
            renderSourceInput
          );
          if (field.key === "colour") {
            return (
              <ColorInputField
                field={inputField}
                key={field.key}
                onChange={onChange}
                quarryId={draft.values.quarry}
                selectedLabel={draft.labels?.colour ?? null}
                value={draft.values[field.key] ?? ""}
              />
            );
          }
          return (
            <MasterOperationInput
              disabled={Boolean(editableFieldKey && field.key !== editableFieldKey)}
              displayDecimalPlaces={
                section === "slabs" && (field.key === "length" || field.key === "width")
                  ? SLAB_DIMENSION_DECIMAL_PLACES
                  : undefined
              }
              field={inputField}
              key={field.key}
              onChange={onChange}
              selectedLabel={draft.labels?.[field.key] ?? null}
              sourceControl={sourceControl}
              value={draft.values[field.key] ?? ""}
            />
          );
        })}
    </>
  );
}
