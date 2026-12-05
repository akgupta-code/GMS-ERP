"use client";

import { PlusIcon, Trash2Icon } from "lucide-react";
import { type ChangeEvent, type MouseEvent, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldGroup, FieldLegend, FieldSet } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { MASTER_LOCK_REASONS } from "@/constants/master-lock-reasons";

interface QuarryColoursFieldProps {
  onAdd: () => void;
  onChange: (id: string, name: string) => void;
  onRemove: (id: string) => void;
  rows: { id: string; locked: boolean; name: string }[];
}

export function QuarryColoursField({ onAdd, onChange, onRemove, rows }: QuarryColoursFieldProps) {
  const changeColour = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      const id = event.currentTarget.dataset.colour;
      if (id) {
        onChange(id, event.target.value);
      }
    },
    [onChange]
  );
  const removeColour = useCallback(
    (event: MouseEvent<HTMLButtonElement>) => {
      const id = event.currentTarget.dataset.colour;
      if (id) {
        onRemove(id);
      }
    },
    [onRemove]
  );
  return (
    <FieldSet>
      <FieldLegend variant="label">Colours</FieldLegend>
      <FieldGroup>
        {rows.map((row, index) => {
          const used = row.locked;
          return (
            <Field data-disabled={used} key={row.id}>
              <div className="flex items-center gap-2">
                <Input
                  aria-label={`Colour ${index + 1}`}
                  data-colour={row.id}
                  disabled={used}
                  id={`quarry-colour-${row.id}`}
                  maxLength={100}
                  onChange={changeColour}
                  required
                  value={row.name}
                />
                <Button
                  aria-label={`Remove colour ${index + 1}`}
                  data-colour={row.id}
                  disabled={used || rows.length === 1}
                  onClick={removeColour}
                  size="icon-sm"
                  type="button"
                  variant="ghost"
                >
                  <Trash2Icon />
                </Button>
              </div>
              {used ? (
                <FieldDescription>{MASTER_LOCK_REASONS.quarries.colour}</FieldDescription>
              ) : null}
            </Field>
          );
        })}
      </FieldGroup>
      <Button className="self-start" onClick={onAdd} size="sm" type="button" variant="outline">
        <PlusIcon data-icon="inline-start" />
        Add colour
      </Button>
    </FieldSet>
  );
}
