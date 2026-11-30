"use client";

import { Trash2Icon } from "lucide-react";
import type { MouseEvent } from "react";
import { DimensionFields } from "@/components/forms/fields/dimension-fields";
import { Button } from "@/components/ui/button";
import { FieldSet } from "@/components/ui/field";
import { DRESSING_PIECE_FIELDS } from "@/constants/factory-form";
import { formatFactoryCode } from "@/lib/factory/factory-codes";
import type { FactoryLine } from "@/lib/factory/factory-operations";

interface DressingPieceRowProps {
  canRemove: boolean;
  code: string;
  index: number;
  line: FactoryLine;
  onChange: (key: string, value: string) => void;
  onRemove: (event: MouseEvent<HTMLElement>) => void;
}

export function DressingPieceRow({
  canRemove,
  code,
  index,
  line,
  onChange,
  onRemove,
}: DressingPieceRowProps) {
  return (
    <FieldSet className="border bg-card p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono text-xs">{formatFactoryCode(code)}</span>
        {canRemove ? (
          <Button
            aria-label={`Remove piece ${index + 1}`}
            data-line={line.id}
            onClick={onRemove}
            size="icon-sm"
            type="button"
            variant="ghost"
          >
            <Trash2Icon />
          </Button>
        ) : null}
      </div>
      <DimensionFields
        className="grid gap-4 sm:grid-cols-3"
        fieldKeyPrefix={line.id}
        fields={DRESSING_PIECE_FIELDS}
        onChange={onChange}
        values={line.values}
      />
    </FieldSet>
  );
}
