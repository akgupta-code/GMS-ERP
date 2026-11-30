import { getDressingCuts, getDressingMachines } from "@/lib/factory/dressing";
import type { FactoryRecords } from "@/lib/factory/factory-operations";
import type { MasterData } from "@/lib/masters/master-data";

// Upgrade shape only: never replay operations or renumber physical output codes.
export function migrateDressingRecords(
  records: FactoryRecords,
  masters: MasterData
): FactoryRecords {
  const pieces = records.pieces.map((record) => {
    const draft = record.operation;
    if (!draft || draft.cuts !== undefined) {
      return record;
    }
    const cuts = getDressingCuts(draft);
    if (cuts.length === 0 || cuts.some((cut) => !cut.values.machine)) {
      throw new Error("Saved dressing cuts could not be migrated.");
    }
    const rate =
      draft.values.appliedCutRate ??
      masters.dressing.find((machine) => machine.id === draft.values.machine)?.values.rate;
    if (rate === undefined || !Number.isFinite(Number(rate)) || Number(rate) < 0) {
      throw new Error("The saved dressing rate could not be resolved.");
    }
    const { machine: _machine, cuts: _cuts, appliedCutRate: _rate, ...values } = draft.values;
    const operation = {
      ...draft,
      cuts: cuts.map((cut) => ({ ...cut, values: { ...cut.values, appliedCutRate: rate } })),
      values,
    };
    return { ...record, operation, related: getDressingMachines(operation) };
  });
  return {
    ...records,
    pieces,
    sawing: records.sawing.map((record) => {
      if (!record.operation || record.operation.inputDressingId) {
        return record;
      }
      const { operation } = record;
      const producer = pieces.find((entry) =>
        entry.operation?.lines.some((line) => line.id === operation.values.piece)
      );
      return producer
        ? { ...record, operation: { ...operation, inputDressingId: producer.id } }
        : record;
    }),
  };
}
