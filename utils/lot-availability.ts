import type { FactoryRecord } from "@/lib/factory/data";

// Shared by the details sheet and the lots row menu, so Start measurement hides in both places together.
export function isLotFullyReserved(record: FactoryRecord, fields: string[][]) {
  const available = fields.find(([label]) => label === "Available slabs")?.[1];
  const reserved = fields.find(([label]) => label === "Reserved slabs")?.[1];
  return (
    record.status === "Reserved" ||
    (record.status === "Available" && available === "0" && Number(reserved) > 0)
  );
}
