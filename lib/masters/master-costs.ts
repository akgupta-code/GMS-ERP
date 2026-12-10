import type { FactoryLine } from "@/lib/factory/factory-operations";
import { findMaster, type MasterData } from "@/lib/masters/master-data";
import { rateOn } from "@/lib/masters/master-rates";

// Callers pass the master data, so the shared factory forms read the current rates.
export function currentTransportRate(
  carrierId: string,
  quarryId: string,
  data: MasterData
): number | undefined {
  const rate = data.transport.find(
    (item) => item.values.carrierId === carrierId && item.values.quarryId === quarryId
  );
  return rate ? Number(rate.values.rate) : undefined;
}
export function appliedValue(values: Record<string, string>, key: string): string | undefined {
  return Object.hasOwn(values, key) ? values[key] : undefined;
}
export function updateRateIdentity(
  values: Record<string, string>,
  key: string,
  value: string
): Record<string, string> {
  const snapshotKeys: Record<string, string[]> = {
    carrier: ["appliedTransportRate"],
    item: ["appliedRate", "appliedUnit"],
    machine: ["appliedCutRate", "appliedAreaRate", "appliedHourRate"],
    quarry: ["appliedTransportRate"],
  };
  const keys = snapshotKeys[key] ?? [];
  return {
    ...Object.fromEntries(Object.entries(values).filter(([entry]) => !keys.includes(entry))),
    [key]: value,
  };
}
export function dressingRate(values: Record<string, string>, data: MasterData): number {
  return Number(
    appliedValue(values, "appliedCutRate") ??
      findMaster("dressing", values.machine, data)?.rate ??
      0
  );
}
/**
 * The factory's power rate in force on a sawing job's start, in ₹ per sq. ft. A saved job keeps the
 * rate it froze (`appliedPowerRate`); otherwise the dated rows the form read price the job on its own
 * day, which is the row the job would freeze.
 */
function powerRate(values: Record<string, string>, data: MasterData): number {
  const applied = appliedValue(values, "appliedPowerRate");
  if (applied !== undefined) {
    return Number(applied);
  }
  const rows = data.power.flatMap(({ values: row }) => {
    const { effectiveOn, rate } = row;
    return effectiveOn && rate ? [{ effectiveOn, rate }] : [];
  });
  const start = values.in ? values.in.slice(0, 10) : "";
  return Number(rateOn(rows, start)?.rate ?? 0);
}

export function sawingRates(values: Record<string, string>, data: MasterData) {
  const machine = findMaster("sawing", values.machine, data);
  return {
    area: Number(appliedValue(values, "appliedAreaRate") ?? machine?.area ?? 0),
    power: powerRate(values, data),
  };
}
export function stockRate(line: FactoryLine, data: MasterData) {
  const item = findMaster("stock", line.values.item, data);
  return {
    rate: Number(appliedValue(line.values, "appliedRate") ?? item?.rate ?? 0),
    unit: appliedValue(line.values, "appliedUnit") ?? item?.unit ?? "",
  };
}
