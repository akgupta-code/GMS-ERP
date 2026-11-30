import type { FactoryRecord, RecordStatus } from "@/lib/factory/data";
import type { FactoryDraft, FactoryLine } from "@/lib/factory/factory-operations";
import type { FormProcessingEntryRow, FormSlabRow } from "@/types/form-slab-row";

/**
 * Form-context rows become the record shape the forms already consume. This is the slab branch of
 * `mapFactoryRecords` applied to one piece's read: the same resolved dimensions, derived stage and
 * status, lot membership and — for an administrator — the same derived costs, so a picker, an
 * area preview or a local check cannot tell the difference.
 */
function formSlabMeasurements(row: FormSlabRow): FactoryDraft["measurements"] {
  const measurements: NonNullable<FactoryDraft["measurements"]> = {};
  if (row.lengthOverride) measurements.length = row.length;
  // A slab's height is stored under the shared `width` key.
  if (row.heightOverride) measurements.width = row.height;
  if (row.thicknessOverride) measurements.thickness = row.thickness;
  return Object.keys(measurements).length > 0 ? measurements : undefined;
}

export function mapFormSlabRows(rows: FormSlabRow[]): FactoryRecord[] {
  return rows.map((slab) => {
    const measurements = formSlabMeasurements(slab);
    const isLotMember = slab.lotCode !== null;
    return {
      date: slab.sawedOut.slice(0, 10),
      id: slab.code,
      material: slab.colourName,
      notes: slab.notes,
      operation: {
        id: slab.code,
        labels: { quarry: slab.quarryName },
        lines: [],
        selectedIds: [],
        values: {
          // A non-admin receives no cost at all; the server starts from the base.
          ...(slab.baseCost === null || slab.cost === null
            ? {}
            : { baseCost: slab.baseCost, cost: slab.cost }),
          ...(slab.scrapCost === null ? {} : { scrapCost: slab.scrapCost }),
          cutAxis: slab.cutAxis,
          dimensionUnit: "in",
          length: slab.length,
          ...(isLotMember ? { lot: slab.lotCode ?? "" } : {}),
          notes: slab.notes,
          piece: slab.pieceCode,
          quarry: slab.quarryId,
          stage: slab.stage,
          thickness: slab.thickness,
          width: slab.height,
        },
        ...(measurements ? { measurements } : {}),
      },
      party: isLotMember ? "" : "Sawing output",
      quantity: "1",
      related: `SAW-${slab.sawingNumber}`,
      status: slab.status as RecordStatus,
    };
  });
}

/** The edited processing entry as `mapFactoryRecords` builds its record. */
export function mapFormProcessingEntry(row: FormProcessingEntryRow): FactoryRecord {
  const code = `PRC-${row.processingNumber}`;
  const lines: FactoryLine[] = row.lines.map((line) => ({
    id: line.lineKey,
    labels: { item: line.item },
    values: {
      item: line.consumableId,
      processedArea: line.processedArea,
      // A non-admin never receives the frozen rate; the shared cost surfaces are hidden.
      ...(line.appliedRate === null ? {} : { appliedRate: line.appliedRate }),
      appliedUnit: line.unit,
    },
  }));
  return {
    date: row.startedAt.slice(0, 10),
    id: code,
    material: row.material,
    notes: row.notes,
    operation: {
      codeFormat: "plain",
      id: code,
      labels: { machine: row.machineName },
      lines,
      scrapAfterProcessing: row.scrapAfterProcessing,
      scrappedIds: row.scrappedCodes,
      scrapReason: row.scrapReason,
      selectedIds: row.slabCodes,
      values: {
        machine: row.lineId,
        notes: row.notes,
        stage: row.stage,
        started: row.startedAt,
      },
    },
    party: row.stage,
    quantity: String(row.slabCodes.length),
    related: row.slabCodes.join(", "),
  };
}
