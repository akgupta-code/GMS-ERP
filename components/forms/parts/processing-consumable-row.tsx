"use client";

import { Trash2Icon } from "lucide-react";
import type { MouseEvent } from "react";
import { MasterOperationInput } from "@/components/forms/fields/master-operation-input";
import { Button } from "@/components/ui/button";
import { FieldGroup, FieldSet } from "@/components/ui/field";
import { CONSUMABLE_WORK_UNIT } from "@/constants/consumables";
import {
  type FactoryLine,
  numberValue,
  type OperationField,
} from "@/lib/factory/factory-operations";
import { stockRate } from "@/lib/masters/master-costs";
import type { MasterData } from "@/lib/masters/master-data";
import type { AccessRole } from "@/lib/shell/access";
import { formatAmount, formatCost } from "@/utils/format-money";

interface ProcessingConsumableRowProps {
  consumableType: string | undefined;
  fields: OperationField[];
  index: number;
  line: FactoryLine;
  master: MasterData;
  onChange: (key: string, value: string, label?: string) => void;
  onRemove: (event: MouseEvent<HTMLElement>) => void;
  role: AccessRole;
}

export function ProcessingConsumableRow({
  consumableType,
  fields,
  index,
  line,
  master,
  onChange,
  onRemove,
  role,
}: ProcessingConsumableRowProps) {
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
              selectedLabel={field.key === "item" ? (line.labels?.item ?? null) : null}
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
          {formatAmount(item.rate)} / {item.unit || CONSUMABLE_WORK_UNIT} ·{" "}
          {formatCost(item.rate * numberValue(line.values, "processedArea"))} processing cost
        </p>
      )}
    </FieldSet>
  );
}
