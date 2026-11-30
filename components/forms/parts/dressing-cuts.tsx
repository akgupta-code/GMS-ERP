"use client";

import { PlusIcon } from "lucide-react";
import { useCallback } from "react";
import { DressingMachineCutRow } from "@/components/forms/parts/dressing-machine-cut-row";
import { useMasterData } from "@/components/providers/master-data-provider";
import { useRole } from "@/components/providers/role-provider";
import { Button } from "@/components/ui/button";
import { FieldGroup, FieldLegend, FieldSet } from "@/components/ui/field";
import { getDressingCuts } from "@/lib/factory/dressing";
import {
  addDressingCutAllocation,
  changeDressingCutMachine,
  getDressingCutAllocations,
  removeDressingCutAllocation,
  setDressingCutAllocationCount,
} from "@/lib/factory/dressing-cut-allocations";
import type { FactoryDraft, FactoryLine, FactoryRecords } from "@/lib/factory/factory-operations";
import { pluralize } from "@/utils/pluralize";

interface DressingCutsProps {
  draft: FactoryDraft;
  onChange: (cuts: FactoryLine[]) => void;
  records: FactoryRecords;
}

export function DressingCuts({ draft, onChange, records }: DressingCutsProps) {
  const cuts = getDressingCuts(draft);
  const allocations = getDressingCutAllocations(cuts);
  const { data: master } = useMasterData();
  const machines = master.dressing;
  const { role } = useRole();
  const selectedMachines = allocations.map((allocation) => allocation.machine);
  const hasUnselectedMachine = machines.some((machine) => !selectedMachines.includes(machine.id));
  const canAdd = !selectedMachines.includes("") && (hasUnselectedMachine || role === "admin");
  const addMachine = useCallback(() => onChange(addDressingCutAllocation(cuts)), [cuts, onChange]);
  const changeCount = useCallback(
    (id: string, count: string) => onChange(setDressingCutAllocationCount(cuts, id, count)),
    [cuts, onChange]
  );
  const changeMachine = useCallback(
    (id: string, machine: string, label: string) =>
      onChange(changeDressingCutMachine(cuts, id, machine, label)),
    [cuts, onChange]
  );
  const removeMachine = useCallback(
    (id: string) => onChange(removeDressingCutAllocation(cuts, id)),
    [cuts, onChange]
  );
  return (
    <FieldSet>
      <FieldLegend>Cuts</FieldLegend>
      <FieldGroup>
        {allocations.map((allocation) => (
          <DressingMachineCutRow
            allocation={allocation}
            canRemove={allocations.length > 1}
            excludedMachines={selectedMachines.filter((machine) => machine !== allocation.machine)}
            key={allocation.id}
            onCountChange={changeCount}
            onMachineChange={changeMachine}
            onRemove={removeMachine}
            records={records}
          />
        ))}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Button disabled={!canAdd} onClick={addMachine} size="sm" type="button" variant="outline">
            <PlusIcon data-icon="inline-start" />
            Add machine
          </Button>
          <output aria-live="polite" className="text-sm tabular-nums">
            Total: {pluralize(cuts.length, "cut")}
          </output>
        </div>
      </FieldGroup>
    </FieldSet>
  );
}
