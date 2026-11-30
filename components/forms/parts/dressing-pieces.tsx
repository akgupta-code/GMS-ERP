"use client";

import { PlusIcon } from "lucide-react";
import { type MouseEvent, useRef } from "react";
import { DressingPieceRow } from "@/components/forms/parts/dressing-piece-row";
import { Button } from "@/components/ui/button";
import { FieldGroup, FieldLegend, FieldSet } from "@/components/ui/field";
import {
  dressingOutputLines,
  type FactoryDraft,
  type FactoryRecords,
} from "@/lib/factory/factory-operations";

interface DressingPiecesProps {
  draft: FactoryDraft;
  onAdd: () => void;
  onChange: (key: string, value: string) => void;
  onRemove: (event: MouseEvent<HTMLElement>) => void;
  records: FactoryRecords;
}

export function DressingPieces({ draft, onAdd, onChange, onRemove, records }: DressingPiecesProps) {
  const fieldSetRef = useRef<HTMLFieldSetElement | null>(null);
  const output = dressingOutputLines({ ...draft, codeFormat: "plain" }, records);

  return (
    <FieldSet ref={fieldSetRef} tabIndex={-1}>
      <FieldLegend>Dressed pieces</FieldLegend>
      <FieldGroup>
        {draft.lines.map((line, index) => (
          <DressingPieceRow
            canRemove={!draft.inputDressingId || index > 0}
            code={draft.values.block ? output[index].id : ""}
            index={index}
            key={line.id}
            line={line}
            onChange={onChange}
            onRemove={onRemove}
          />
        ))}
        <Button className="w-fit" onClick={onAdd} size="sm" type="button" variant="outline">
          <PlusIcon data-icon="inline-start" />
          Add piece
        </Button>
      </FieldGroup>
    </FieldSet>
  );
}
