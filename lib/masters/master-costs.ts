import type { FactoryLine } from "@/lib/factory/factory-operations";
import { findMaster, type MasterData } from "@/lib/masters/master-data";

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
export function sawingRates(values: Record<string, string>, data: MasterData) {
  const machine = findMaster("sawing", values.machine, data);
  return {
    area: Number(appliedValue(values, "appliedAreaRate") ?? machine?.area ?? 0),
  };
}
export function stockRate(line: FactoryLine, data: MasterData) {
  const item = findMaster("stock", line.values.item, data);
  return {
    rate: Number(appliedValue(line.values, "appliedRate") ?? item?.rate ?? 0),
    unit: appliedValue(line.values, "appliedUnit") ?? item?.unit ?? "",
  };
}
