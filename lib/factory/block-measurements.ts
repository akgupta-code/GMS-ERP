import {
  decimal,
  type FactoryRecords,
  getBilledQuantity,
  getReceivingBlockLines,
} from "@/lib/factory/factory-operations";

// Retain historical billing and explicitly flag old dimensions, rather than
// presenting measurements entered at purchase as confirmed receiving measurements.
export function migrateBlockMeasurements(records: FactoryRecords): FactoryRecords {
  return {
    ...records,
    blocks: records.blocks.map((block) => {
      const { operation } = block;
      if (!operation) {
        return block;
      }
      const { length, width, height, ...remaining } = operation.values;
      const billedQuantity =
        operation.values.unit === "CBM" ? String(getBilledQuantity(operation.values)) : "";
      return {
        ...block,
        operation: {
          ...operation,
          values: {
            ...remaining,
            ...(length === undefined ? {} : { legacyPurchaseLength: length }),
            ...(width === undefined ? {} : { legacyPurchaseWidth: width }),
            ...(height === undefined ? {} : { legacyPurchaseHeight: height }),
            billedQuantity,
          },
        },
        quantity: operation.values.unit === "CBM" ? decimal(Number(billedQuantity), 3) : "—",
      };
    }),
    receiving: records.receiving.map((receipt) => {
      if (!receipt.operation || receipt.operation.lines.length > 0) {
        return receipt;
      }
      return {
        ...receipt,
        operation: {
          ...receipt.operation,
          lines: getReceivingBlockLines(receipt.operation, records),
        },
      };
    }),
  };
}
