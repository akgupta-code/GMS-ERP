import type { FactoryRecords } from "@/lib/factory/factory-operations";

// Preserve saved processing semantics and freeze sale costs without repricing history.
export function migrateScrapRecords(
  records: Omit<FactoryRecords, "scrap"> & Partial<Pick<FactoryRecords, "scrap">>
): FactoryRecords {
  return {
    ...records,
    processing: records.processing.map((record) =>
      record.operation && record.operation.scrapAfterProcessing === undefined
        ? {
            ...record,
            operation: { ...record.operation, scrapAfterProcessing: false },
          }
        : record
    ),
    sales: records.sales.map((sale) =>
      sale.operation
        ? {
            ...sale,
            operation: {
              ...sale.operation,
              lines: sale.operation.lines.map((line) => ({
                ...line,
                values: {
                  ...line.values,
                  allocatedCost:
                    line.values.allocatedCost ??
                    records.slabs.find((slab) => slab.id === line.id)?.operation?.values.cost ??
                    "0",
                },
              })),
            },
          }
        : sale
    ),
    scrap: records.scrap ?? [],
  };
}
