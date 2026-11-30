"use client";

import { Trash2Icon } from "lucide-react";
import type { MouseEvent } from "react";
import { MasterOperationInput } from "@/components/forms/fields/master-operation-input";
import { useMasterData } from "@/components/providers/master-data-provider";
import { Button } from "@/components/ui/button";
import { FieldGroup, FieldSet } from "@/components/ui/field";
import { CONSUMABLE_WORK_UNIT } from "@/constants/consumables";
import {
  type FactoryLine,
  type FactoryRecords,
  money,
  numberValue,
  type OperationField,
} from "@/lib/factory/factory-operations";
import { stockRate } from "@/lib/masters/master-costs";
import type { AccessRole } from "@/lib/shell/access";

interface ProcessingConsumableRowProps {
  consumableType: string | undefined;
  fields: OperationField[];
  index: number;
  line: FactoryLine;
  onChange: (key: string, value: string, label?: string) => void;
  onRemove: (event: MouseEvent<HTMLElement>) => void;
  records: FactoryRecords;
  role: AccessRole;
}

export function ProcessingConsumableRow({
  consumableType,
  fields,
  index,
  line,
  onChange,
  onRemove,
  records,
  role,
}: ProcessingConsumableRowProps) {
  const { data: master } = useMasterData();
  const item = stockRate(line, master);
  return (
    <FieldSet className="border bg-card p-4">
      <FieldGroup className="grid gap-4 sm:grid-cols-2">
        {fields.map((field) => (
          <div className="flex min-w-0 items-end gap-3" key={field.key}>
            <MasterOperationInput
              disabled={field.key === "processedArea"}
              field={{ ...field, key: `${line.id}::${field.key}` }}
              fixedValues={
                field.master === "stock" && consumableType
                  ? { type: consumableType, unit: CONSUMABLE_WORK_UNIT }
                  : undefined
              }
              onChange={onChange}
              records={records}
              unit={field.key === "processedArea" ? CONSUMABLE_WORK_UNIT : undefined}
              value={line.values[field.key] ?? ""}
            />
            {field.key === "processedArea" && (
              <Button
                aria-label={`Remove consumable ${index + 1}`}
                className="justify-self-end"
                data-line={line.id}
                onClick={onRemove}
                size="icon-sm"
                type="button"
                variant="ghost"
              >
                <Trash2Icon />
              </Button>
            )}
          </div>
        ))}
      </FieldGroup>
      {role === "admin" && (
        <p className="text-muted-foreground text-xs">
          {money(item.rate, 2)} / {item.unit || CONSUMABLE_WORK_UNIT} ·{" "}
          {money(item.rate * numberValue(line.values, "processedArea"), 2)} processing cost
        </p>
      )}
    </FieldSet>
  );
}
