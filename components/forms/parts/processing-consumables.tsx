"use client";

import { PlusIcon } from "lucide-react";
import { type MouseEvent, useRef } from "react";
import { MasterCreateAction } from "@/components/forms/fields/master-create-action";
import { ProcessingConsumableRow } from "@/components/forms/parts/processing-consumable-row";
import { useRole } from "@/components/providers/role-provider";
import { Button } from "@/components/ui/button";
import { FieldDescription, FieldGroup, FieldLegend, FieldSet } from "@/components/ui/field";
import { CONSUMABLE_WORK_UNIT } from "@/constants/consumables";
import type { FactoryDraft, OperationField } from "@/lib/factory/factory-operations";
import { getProcessingConsumableType } from "@/lib/masters/consumables";
import type { MasterData, MasterRecord } from "@/lib/masters/master-data";

interface ProcessingConsumablesProps {
  draft: FactoryDraft;
  /** The master rows this draft names, read on demand. */
  master: MasterData;
  onAdd: () => void;
  onChange: (key: string, value: string, label?: string) => void;
  onCreateConsumable: (record: MasterRecord) => void;
  onRemove: (event: MouseEvent<HTMLElement>) => void;
}

export function ProcessingConsumables({
  draft,
  master,
  onAdd,
  onChange,
  onCreateConsumable,
  onRemove,
}: ProcessingConsumablesProps) {
  const { role } = useRole();
  const fieldSetRef = useRef<HTMLFieldSetElement | null>(null);
  const consumableType = getProcessingConsumableType(draft.values.stage);
  const fields: OperationField[] = [
    { key: "item", label: "Consumable", master: "stock" },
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
      <FieldGroup>
        {draft.lines.map((line, index) => (
          <ProcessingConsumableRow
            consumableType={consumableType}
            fields={fields}
            index={index}
            key={line.id}
            line={line}
            master={master}
            onChange={onChange}
            onRemove={onRemove}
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
        />
        <Button className="w-fit" onClick={onAdd} size="sm" type="button" variant="outline">
          <PlusIcon data-icon="inline-start" />
          Add consumable
        </Button>
      </FieldGroup>
    </FieldSet>
  );
}
