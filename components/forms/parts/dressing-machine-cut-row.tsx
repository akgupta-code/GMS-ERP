"use client";

import { NumberField } from "@base-ui/react/number-field";
import { MinusIcon, PlusIcon, XIcon } from "lucide-react";
import { useCallback } from "react";
import { MasterOperationInput } from "@/components/forms/fields/master-operation-input";
import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import type { FactoryRecords } from "@/lib/factory/factory-operations";
import { appliedValue } from "@/lib/masters/master-costs";
import type { DressingCutAllocation } from "@/types/dressing-cut-allocation";

interface DressingMachineCutRowProps {
  allocation: DressingCutAllocation;
  canRemove: boolean;
  excludedMachines: string[];
  onCountChange: (id: string, count: string) => void;
  onMachineChange: (id: string, machine: string, label: string) => void;
  onRemove: (id: string) => void;
  records: FactoryRecords;
}

function getCountValue(input: string | undefined, count: number): number | null {
  if (input === undefined) {
    return count;
  }
  const value = Number(input);
  return input.trim().length > 0 && Number.isFinite(value) ? value : null;
}

export function DressingMachineCutRow({
  allocation,
  canRemove,
  excludedMachines,
  onCountChange,
  onMachineChange,
  onRemove,
  records,
}: DressingMachineCutRowProps) {
  const countInput = appliedValue(allocation.cuts[0].values, "cutCountInput");
  const count = allocation.cuts.length;
  const value = getCountValue(countInput, count);
  const valid = countInput === undefined;
  const id = `dressing-cut-count-${allocation.id}`;
  const machineLabel = allocation.machineLabel || "this machine";
  const changeCount = useCallback(
    (next: number | null) => onCountChange(allocation.id, next === null ? "" : String(next)),
    [allocation.id, onCountChange]
  );
  const changeMachine = useCallback(
    (_key: string, machine: string, label?: string) =>
      onMachineChange(allocation.id, machine, label ?? ""),
    [allocation.id, onMachineChange]
  );
  const removeMachine = useCallback(() => onRemove(allocation.id), [allocation.id, onRemove]);

  return (
    <div className="grid gap-x-5 gap-y-3 sm:grid-cols-2">
      <div className="min-w-0">
        <MasterOperationInput
          excludedOptions={excludedMachines}
          field={{ key: `dressing-machine-${allocation.id}`, label: "Machine", master: "dressing" }}
          onChange={changeMachine}
          records={records}
          value={allocation.machine}
        />
      </div>
      <div className="flex min-w-0 items-end gap-3">
        <Field className="w-32 shrink-0" data-invalid={!valid}>
          <div className="flex min-h-6 items-center">
            <FieldLabel htmlFor={id}>Cuts</FieldLabel>
          </div>
          <NumberField.Root
            allowWheelScrub={false}
            format={{ useGrouping: false }}
            id={id}
            min={1}
            onValueChange={changeCount}
            required
            smallStep={1}
            snapOnStep
            step={1}
            value={value}
          >
            <NumberField.Group className="flex h-8 w-full items-center border border-input transition-colors focus-within:border-ring focus-within:ring-1 focus-within:ring-ring/50 has-[[aria-invalid=true]]:border-destructive has-[[aria-invalid=true]]:ring-1 has-[[aria-invalid=true]]:ring-destructive/20 dark:bg-input/30 dark:has-[[aria-invalid=true]]:ring-destructive/40">
              <NumberField.Decrement
                aria-label={`Decrease cuts for ${machineLabel}`}
                render={
                  <Button className="h-full border-0" size="icon" type="button" variant="ghost" />
                }
              >
                <MinusIcon />
              </NumberField.Decrement>
              <NumberField.Input
                aria-invalid={!valid}
                aria-label={`Cuts for ${machineLabel}`}
                className="h-full min-w-0 flex-1 border-0 bg-transparent text-center tabular-nums shadow-none focus-visible:ring-0 dark:bg-transparent"
                inputMode="numeric"
                render={<Input />}
              />
              <NumberField.Increment
                aria-label={`Increase cuts for ${machineLabel}`}
                render={
                  <Button className="h-full border-0" size="icon" type="button" variant="ghost" />
                }
              >
                <PlusIcon />
              </NumberField.Increment>
            </NumberField.Group>
          </NumberField.Root>
        </Field>
        <Button
          aria-label={`Remove ${machineLabel}`}
          disabled={!canRemove}
          onClick={removeMachine}
          size="icon"
          type="button"
          variant="ghost"
        >
          <XIcon />
        </Button>
      </div>
    </div>
  );
}
