import { createRecordId } from "@/lib/factory/create-record-id";
import { type FactoryLine, withDraftLabel } from "@/lib/factory/factory-operations";
import { updateRateIdentity } from "@/lib/masters/master-costs";
import type { DressingCutAllocation } from "@/types/dressing-cut-allocation";

export function getDressingCutAllocations(cuts: FactoryLine[]): DressingCutAllocation[] {
  const allocations = new Map<string, DressingCutAllocation>();
  for (const cut of cuts) {
    const { machine } = cut.values;
    const existing = allocations.get(machine);
    if (existing) {
      existing.cuts.push(cut);
    } else {
      allocations.set(machine, {
        cuts: [cut],
        id: cut.id,
        machine,
        machineLabel: cut.labels?.machine ?? "",
      });
    }
  }
  return [...allocations.values()];
}

export function addDressingCutAllocation(cuts: FactoryLine[]): FactoryLine[] {
  return cuts.some((cut) => !cut.values.machine)
    ? cuts
    : [...cuts, { id: createRecordId(), values: { machine: "" } }];
}

export function changeDressingCutMachine(
  cuts: FactoryLine[],
  allocationId: string,
  machine: string,
  machineLabel: string
): FactoryLine[] {
  const allocation = getDressingCutAllocations(cuts).find((item) => item.id === allocationId);
  if (
    !allocation ||
    allocation.machine === machine ||
    cuts.some((cut) => cut.values.machine === machine)
  ) {
    return cuts;
  }
  const ids = new Set(allocation.cuts.map((cut) => cut.id));
  return cuts.map((cut) =>
    ids.has(cut.id)
      ? {
          ...cut,
          labels: withDraftLabel(cut.labels, "machine", machine, machineLabel),
          values: updateRateIdentity(cut.values, "machine", machine),
        }
      : cut
  );
}

function resizeDressingCutAllocation(
  cuts: FactoryLine[],
  allocationId: string,
  count: number
): FactoryLine[] {
  const allocation = getDressingCutAllocations(cuts).find((item) => item.id === allocationId);
  if (
    !(allocation && Number.isSafeInteger(count)) ||
    count < 1 ||
    count === allocation.cuts.length
  ) {
    return cuts;
  }
  if (count < allocation.cuts.length) {
    const removed = new Set(allocation.cuts.slice(count).map((cut) => cut.id));
    return cuts.filter((cut) => !removed.has(cut.id));
  }
  // Existing cuts keep their individual historical snapshots. New cuts capture
  // the current machine rate on save rather than copying an older cut's rate.
  return [
    ...cuts,
    ...Array.from({ length: count - allocation.cuts.length }, () => ({
      id: createRecordId(),
      labels: { machine: allocation.machineLabel },
      values: { machine: allocation.machine },
    })),
  ];
}

export function removeDressingCutAllocation(
  cuts: FactoryLine[],
  allocationId: string
): FactoryLine[] {
  const allocation = getDressingCutAllocations(cuts).find((item) => item.id === allocationId);
  if (!allocation || allocation.cuts.length === cuts.length) {
    return cuts;
  }
  const removed = new Set(allocation.cuts.map((cut) => cut.id));
  return cuts.filter((cut) => !removed.has(cut.id));
}

export function setDressingCutAllocationCount(
  cuts: FactoryLine[],
  allocationId: string,
  input: string
): FactoryLine[] {
  const allocation = getDressingCutAllocations(cuts).find((item) => item.id === allocationId);
  if (!allocation) {
    return cuts;
  }
  const count = Number(input);
  const valid = Number.isSafeInteger(count) && count > 0;
  const resized = valid ? resizeDressingCutAllocation(cuts, allocationId, count) : cuts;
  // Keep invalid text in the form draft so both native and operation validation
  // reject it, without deleting the row or changing its last valid cut records.
  return resized.map((cut) => {
    if (cut.id !== allocationId) {
      return cut;
    }
    const { cutCountInput: _input, ...values } = cut.values;
    return { ...cut, values: valid ? values : { ...values, cutCountInput: input } };
  });
}
