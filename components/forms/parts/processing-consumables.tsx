"use client";

import { PlusIcon } from "lucide-react";
import { type MouseEvent, useRef } from "react";
import { MasterCreateAction } from "@/components/forms/fields/master-create-action";
import { ProcessingConsumableRow } from "@/components/forms/parts/processing-consumable-row";
import { useMasterData } from "@/components/providers/master-data-provider";
import { useRole } from "@/components/providers/role-provider";
import { Button } from "@/components/ui/button";
import { FieldDescription, FieldGroup, FieldLegend, FieldSet } from "@/components/ui/field";
import { CONSUMABLE_WORK_UNIT } from "@/constants/consumables";
import type {
  FactoryDraft,
  FactoryRecords,
  OperationField,
} from "@/lib/factory/factory-operations";
import { getProcessingConsumableIds, getProcessingConsumableType } from "@/lib/masters/consumables";
import type { MasterRecord } from "@/lib/masters/master-data";

interface ProcessingConsumablesProps {
  draft: FactoryDraft;
  onAdd: () => void;
  onChange: (key: string, value: string, label?: string) => void;
  onCreateConsumable: (record: MasterRecord) => void;
  onRemove: (event: MouseEvent<HTMLElement>) => void;
  records: FactoryRecords;
}

export function ProcessingConsumables({
  draft,
  onAdd,
  onChange,
  onCreateConsumable,
  onRemove,
  records,
}: ProcessingConsumablesProps) {
  const { role } = useRole();
  const fieldSetRef = useRef<HTMLFieldSetElement | null>(null);
  const consumables = useMasterData().data.stock;
  const eligibleConsumables = getProcessingConsumableIds(draft.values.stage, consumables);
  const consumableType = getProcessingConsumableType(draft.values.stage);
  const fields: OperationField[] = [
    { key: "item", label: "Consumable", master: "stock", options: eligibleConsumables },
    { key: "processedArea", label: "Processed area", type: "number" },
  ];

  return (
    <FieldSet ref={fieldSetRef} tabIndex={-1}>
      <FieldLegend>Consumables used</FieldLegend>
      {draft.scrapAfterProcessing === false && (
        <FieldDescription>
          Legacy entry: processed area excludes slabs scrapped in this job.
        </FieldDescription>
      )}
      {eligibleConsumables.length === 0 && (
        <FieldDescription role="status">
          No consumables are configured for this stage.{" "}
          {role === "admin"
            ? "Create a consumable to continue."
            : "Ask an admin to add one in Master data."}
        </FieldDescription>
      )}
      <FieldGroup>
        {draft.lines.map((line, index) => (
          <ProcessingConsumableRow
            consumableType={consumableType}
            fields={fields}
            index={index}
            key={line.id}
            line={line}
            onChange={onChange}
            onRemove={onRemove}
            records={records}
            role={role}
          />
        ))}
        <MasterCreateAction
          category="stock"
          finalFocus={fieldSetRef}
          fixedValues={
            consumableType ? { type: consumableType, unit: CONSUMABLE_WORK_UNIT } : undefined
          }
          hidden={draft.lines.length > 0}
          onCreated={onCreateConsumable}
          records={records}
        />
        <Button
          className="w-fit"
          disabled={eligibleConsumables.length === 0}
          onClick={onAdd}
          size="sm"
          type="button"
          variant="outline"
        >
          <PlusIcon data-icon="inline-start" />
          Add consumable
        </Button>
      </FieldGroup>
    </FieldSet>
  );
}
