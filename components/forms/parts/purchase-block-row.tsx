"use client";

import { Trash2Icon } from "lucide-react";
import { useCallback } from "react";
import { OperationInput } from "@/components/forms/fields/operation-input";
import { Button } from "@/components/ui/button";
import { FieldGroup, FieldLegend, FieldSet } from "@/components/ui/field";
import { PURCHASE_BLOCK_FIELDS } from "@/constants/factory-form";
import { formatFactoryCode } from "@/lib/factory/factory-codes";
import { type FactoryLine, getBlockPurchaseAmount } from "@/lib/factory/factory-operations";
import { formatAmount } from "@/utils/format-money";

interface PurchaseBlockRowProps {
  canRemove: boolean;
  code: string;
  index: number;
  line: FactoryLine;
  onChange: (key: string, value: string) => void;
  /** Absent when the batch's rows are fixed, as in an edit. */
  onRemove?: (id: string) => void;
  unit: string;
}

export function PurchaseBlockRow({
  line,
  index,
  code,
  unit,
  canRemove,
  onChange,
  onRemove,
}: PurchaseBlockRowProps) {
  const remove = useCallback(() => onRemove?.(line.id), [line.id, onRemove]);
  const amount = getBlockPurchaseAmount({ ...line.values, unit });
  return (
    <FieldSet className="min-w-0 border bg-card p-4">
      <FieldLegend variant="label">Block {index + 1}</FieldLegend>
      <div className="flex items-center justify-between gap-3">
        <code className="font-mono text-xs">
          {formatFactoryCode(code) || "Select quarry and marking date"}
        </code>
        {onRemove ? (
          <Button
            aria-label={`Remove block ${index + 1}`}
            disabled={!canRemove}
            onClick={remove}
            size="icon-sm"
            type="button"
            variant="ghost"
          >
            <Trash2Icon />
          </Button>
        ) : null}
      </div>
      <FieldGroup className="grid gap-4 sm:grid-cols-2">
        {PURCHASE_BLOCK_FIELDS.filter(
          (field) => field.key !== "billedQuantity" || unit === "CBM"
        ).map((field) => (
          <OperationInput
            field={{
              ...field,
              key: `${line.id}::${field.key}`,
              label: field.key === "price" && unit === "Lump sum" ? "Block price (₹)" : field.label,
            }}
            key={field.key}
            onChange={onChange}
            value={line.values[field.key] ?? ""}
          />
        ))}
      </FieldGroup>
      <dl className="flex flex-wrap justify-between gap-3 text-xs tabular-nums">
        <div className="flex gap-2">
          <dt className="text-muted-foreground">Amount</dt>
          <dd>{formatAmount(amount)}</dd>
        </div>
      </dl>
    </FieldSet>
  );
}
