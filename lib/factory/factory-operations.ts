import { format } from "date-fns";
import { PROCESSING_STAGES } from "@/constants/consumables";
import { MILLISECONDS_PER_HOUR } from "@/constants/date-time";
import {
  CUBIC_CENTIMETRES_PER_CUBIC_METRE,
  VOLUME_TOLERANCE_CUBIC_METRES,
} from "@/constants/measurements";
import type { FactoryRecord, FactorySectionId, RecordStatus } from "@/lib/factory/data";
import {
  getCurrentDressedPieces,
  getDressedPieceCosts,
  getDressingCost,
  getDressingCuts,
  getDressingInput,
  getDressingMachines,
  getDressingPieceSequence,
  getRootBlockCode,
  getSawingInput,
  withDressingSource,
} from "@/lib/factory/dressing";
import { formatFactoryCode } from "@/lib/factory/factory-codes";
import { getUnallocatedPolishedSlabs } from "@/lib/factory/lot-stock";
import {
  getSawingWastage,
  getSlabSawingSource,
  idealSlabCount,
  sawingOutputArea,
  sawingSlabCount,
  slabVolume,
  withSawingSource,
} from "@/lib/factory/sawing";
import {
  getSawingCutAxis,
  slabAreaSqFt,
  slabDimensionText,
  slabExceedsPiece,
  slabSourceDimensions,
} from "@/lib/factory/slab-dimensions";
import { processedSlabIds, successfulSlabIds } from "@/lib/factory/slab-scrap";
import {
  getBlockNumberingConfig,
  getNextBlockCodeForQuarry,
  validateBlockNumberingConfig,
} from "@/lib/masters/block-numbering";
import { getProcessingConsumableIds } from "@/lib/masters/consumables";
import {
  appliedValue,
  currentTransportRate,
  sawingRates,
  stockRate,
} from "@/lib/masters/master-costs";
import {
  findMaster,
  getMasterLabel,
  getQuarryColourIds,
  getQuarryColourLabel,
  type MasterCategory,
  type MasterData,
} from "@/lib/masters/master-data";
import { slabIsReserved } from "@/lib/sales/booking-stock";
import { saleCustomerLabel, validateSaleCustomer } from "@/lib/sales/sale-customers";
import { dressingSavedCutRateSchema } from "@/lib/validations/dressing";
import { factoryFieldSchema } from "@/lib/validations/factory-field";
import { positiveCentimetreDimensionsSchema } from "@/lib/validations/measurements";
import {
  processingConsumableRowSchema,
  processingScrapSelectionSchema,
  processingSelectionSchema,
} from "@/lib/validations/processing";
import { purchaseBilledQuantitySchema, purchaseFieldSchema } from "@/lib/validations/purchase";
import { sawingCutAxisSchema } from "@/lib/validations/sawing";
import type { ContractorProductionAdmission } from "@/types/contractor";
import type { FactoryFormContext } from "@/types/factory-form-context";
import type { LotImage } from "@/types/lot-image";
import type { SaleBooking } from "@/types/sale-booking";
import type { SlabScrapEntry } from "@/types/slab-scrap";
import { formatDisplayDateTime } from "@/utils/format-date";
import { pluralize } from "@/utils/pluralize";
import { getSaleAllowance } from "@/utils/sale-allowance";

export type FactorySection = Exclude<FactorySectionId, "slabs">;
export type FactoryRecords = Record<FactorySectionId, FactoryRecord[]> & {
  bookings: SaleBooking[];
  scrap: SlabScrapEntry[];
};
export interface FactoryLine {
  id: string;
  /** Display text for this line's master references, keyed like `values`. */
  labels?: Record<string, string>;
  values: Record<string, string>;
}
export interface FactoryDraft {
  /** Replay retains padded IDs for legacy logs; new logs use plain serial numbers. */
  codeFormat?: "plain";
  contractorProduction?: ContractorProductionAdmission[];
  customerId?: string;
  /** Legacy customer names are kept for historical sales until explicitly edited. */
  customers?: string[];
  cuts?: FactoryLine[];
  id: string;
  inputDressingId?: string;
  /**
   * Display text for the draft's master references, keyed like `values`. A reference is the
   * master's id, so a rename in Master data never invalidates a saved draft.
   */
  labels?: Record<string, string>;
  lines: FactoryLine[];
  lotIds?: string[];
  lotImages?: LotImage[];
  lotPrices?: Record<string, string>;
  measurements?: Partial<{ length: string; thickness: string; width: string }>;
  /** Highest assigned output sequence, retained even when an unused output is removed. */
  pieceSequence?: number;
  purchaseId?: string;
  /** Absent on historical sales that deducted a manually entered allowance. */
  salePricing?: "billed-area";
  sawingRanges?: { from: string; to: string; length: string; width: string }[];
  /** False only for saved legacy jobs that excluded scrap from this process's costs. */
  scrapAfterProcessing?: boolean;
  scrappedIds?: string[];
  scrapReason?: string;
  selectedIds: string[];
  values: Record<string, string>;
}
export interface OperationField {
  description?: string;
  /** A numeric field that only accepts whole numbers (drives the mobile keypad). */
  integer?: boolean;
  key: string;
  label: string;
  master?: MasterCategory;
  optional?: boolean;
  optionGroups?: { label: string; options: readonly string[] }[];
  /** Ready-made rows for a list the caller reads itself; they replace `options` when given. */
  optionItems?: { label: string; value: string }[];
  options?: readonly string[];
  source?: "blocks" | "pieces" | "lots" | "dressing";
  type?: "number" | "date" | "datetime-local";
}
export interface FactoryStage {
  action: string;
  columns: string[];
  fields: OperationField[];
  label: string;
  section: FactorySection;
  step: string;
}

export const factoryStages: FactoryStage[] = [
  {
    action: "New purchase",
    columns: [
      "Purchase batch",
      "Billed quantity",
      "Actual received volume",
      "Unit",
      "Price / unit",
      "Purchase cost",
    ],
    fields: [
      { key: "quarry", label: "Quarry", master: "quarries" },
      { key: "marked", label: "Date of marking", type: "date" },
      { key: "unit", label: "Pricing method", options: ["CBM", "Lump sum"] },
      { key: "colour", label: "Colour" },
      { key: "billedQuantity", label: "Billed quantity (m³)", optional: true, type: "number" },
      { key: "price", label: "Price per unit (₹)", type: "number" },
    ],
    label: "Block Purchases",
    section: "blocks",
    step: "S1",
  },
  {
    action: "Receive blocks",
    columns: ["Block codes", "Source quarry", "Actual received volume", "Transport charge"],
    fields: [
      { key: "quarry", label: "Source quarry", master: "quarries" },
      { key: "carrier", label: "Carrier", master: "carriers" },
      { key: "received", label: "Received date + time", type: "datetime-local" },
    ],
    label: "Blocks Received",
    section: "receiving",
    step: "S2",
  },
  {
    action: "Dress block",
    columns: [
      "Machine",
      "Cuts",
      "Original dimensions",
      "Input dimensions",
      "Output pieces",
      "Dressing wastage",
      "Dressing cost",
    ],
    fields: [
      { key: "block", label: "Block / dressed piece", source: "dressing" },
      { key: "dressed", label: "Dressing date + time", type: "datetime-local" },
    ],
    label: "Dressing",
    section: "pieces",
    step: "S3",
  },
  {
    action: "New sawing job",
    columns: [
      "Dressed piece",
      "Thickness",
      "Output / ideal",
      "Duration",
      "Dimensional wastage",
      "Sawing wastage",
      "Sawing cost",
    ],
    fields: [
      { key: "piece", label: "Dressed piece code", source: "pieces" },
      { key: "machine", label: "Sawing machine", master: "sawing" },
      { key: "in", label: "Sawing IN", type: "datetime-local" },
      { key: "out", label: "Sawing OUT", type: "datetime-local" },
      { key: "thickness", label: "Slab thickness (mm)", type: "number" },
      { key: "kerf", label: "Saw kerf (mm)", type: "number" },
      { key: "length", label: "Slab length (in)", type: "number" },
      { key: "width", label: "Slab height (in)", type: "number" },
      { integer: true, key: "count", label: "Number of slabs", type: "number" },
    ],
    label: "Sawing",
    section: "sawing",
    step: "S4",
  },
  {
    action: "Log process",
    columns: ["Slab UINs", "Good slabs", "Scrapped slabs", "Consumables", "Processing cost"],
    fields: [
      { key: "stage", label: "Process stage", options: PROCESSING_STAGES },
      { key: "started", label: "Process date + time", type: "datetime-local" },
      { key: "machine", label: "Processing line", master: "processing" },
    ],
    label: "Processing",
    section: "processing",
    step: "S5",
  },
  {
    action: "Create lot",
    columns: [
      "Lot Name",
      "Source quarry",
      "Total slabs",
      "Available slabs",
      "Reserved slabs",
      "Cumulative sq. ft.",
      "Quoted price / sq. ft.",
      "Production cost",
      "Avg. cost / sq. ft.",
    ],
    fields: [
      // Optional so historical lots remain valid during edits and source-log replay.
      {
        key: "lotName",
        label: "Lot Name",
        optional: true,
      },
      { key: "stocked", label: "Moved to stockyard", type: "datetime-local" },
      {
        key: "quotedPrice",
        label: "Quoted price per sq. ft. (₹)",
        optional: true,
        type: "number",
      },
    ],
    label: "Inventory",
    section: "lots",
    step: "S6",
  },
  {
    action: "New sale",
    columns: [
      "Actual sq. ft.",
      "Billed sq. ft.",
      "Difference",
      "Sale price / sq. ft.",
      "Sale total",
      "Net earnings",
    ],
    fields: [
      { key: "lot", label: "Inventory lot", source: "lots" },
      { key: "sold", label: "Sale date", type: "date" },
      {
        key: "price",
        label: "Sale price per billed sq. ft. (₹)",
        optional: true,
        type: "number",
      },
    ],
    label: "Sales",
    section: "sales",
    step: "S7",
  },
];

export function getFactoryStage(section: FactorySectionId) {
  return factoryStages.find((stage) => stage.section === section);
}
export function getFactoryFields(section: FactorySectionId, master: MasterData): OperationField[] {
  if (section === "slabs") {
    return [
      { key: "length", label: "Length (in)", type: "number" },
      { key: "width", label: "Height (in)", type: "number" },
      { key: "thickness", label: "Slab thickness (mm)", type: "number" },
    ];
  }
  return (getFactoryStage(section)?.fields ?? []).map((field) =>
    field.master
      ? {
          ...field,
          optionItems: master[field.master].map((record) => ({
            label: record.values.name,
            value: record.id,
          })),
        }
      : field
  );
}
export function numberValue(values: Record<string, string>, key: string) {
  const value = Number(values[key]);
  return Number.isFinite(value) ? value : 0;
}
/** Block volume in m³ = length (cm) × width (cm) × height (cm) ÷ 1,000,000, unrounded. */
export function volume(values: Record<string, string>) {
  return (
    (numberValue(values, "length") * numberValue(values, "width") * numberValue(values, "height")) /
    CUBIC_CENTIMETRES_PER_CUBIC_METRE
  );
}
export function hasBlockDimensions(values: Record<string, string>): boolean {
  return positiveCentimetreDimensionsSchema.safeParse(values).success;
}

/**
 * Billed quantity in m³: the entered billed quantity, or the measured volume for old purchases
 * that never recorded one. Unrounded.
 */
export function getBilledQuantity(values: Record<string, string>): number {
  return Object.hasOwn(values, "billedQuantity")
    ? numberValue(values, "billedQuantity")
    : volume(values);
}

export function getReceivingBlockLines(
  draft: FactoryDraft,
  records: FactoryRecords
): FactoryLine[] {
  return draft.selectedIds.map((id) => {
    const saved = draft.lines.find((line) => line.id === id);
    if (saved) {
      return saved;
    }
    const legacy = records.blocks.find((block) => block.id === id)?.operation?.values ?? {};
    return {
      id,
      values: hasBlockDimensions(legacy)
        ? {
            height: legacy.height,
            legacyDimensions: "true",
            length: legacy.length,
            width: legacy.width,
          }
        : { height: "", length: "", width: "" },
    };
  });
}

export function getReceivedBlockLine(
  blockId: string,
  records: FactoryRecords
): FactoryLine | undefined {
  const receipt = records.receiving.find((record) =>
    record.operation?.selectedIds.includes(blockId)
  )?.operation;
  return receipt
    ? getReceivingBlockLines(receipt, records).find((line) => line.id === blockId)
    : undefined;
}

export function receivedVolumeText(line: FactoryLine | undefined): string {
  if (!(line && hasBlockDimensions(line.values))) {
    return "Not measured";
  }
  return `${decimal(volume(line.values), 3)} m³${line.values.legacyDimensions === "true" ? " · Legacy dimensions" : ""}`;
}
export function receivedDimensionsText(line: FactoryLine | undefined): string {
  if (!(line && hasBlockDimensions(line.values))) {
    return "Not measured";
  }
  return `${dimensionText(line.values)}${line.values.legacyDimensions === "true" ? " · Legacy dimensions" : ""}`;
}
/** A slab's area in sq. ft. = length (in) × height (in) ÷ 144, unrounded (see `slabAreaSqFt`). */
export function slabArea(values: Record<string, string>) {
  return slabAreaSqFt(values);
}
export function money(value: number, digits = 0) {
  return new Intl.NumberFormat("en-IN", {
    currency: "INR",
    maximumFractionDigits: digits,
    minimumFractionDigits: digits,
    style: "currency",
  }).format(value);
}
export function formatQuotedPrice(value: string | undefined): string {
  return value?.trim() ? money(Number(value), 2) : "Not set";
}
export function decimal(value: number, digits = 2) {
  return value.toLocaleString("en-IN", {
    maximumFractionDigits: digits,
    minimumFractionDigits: digits,
  });
}
export function formatSaleAllowance(value: number | null): string {
  return value === null ? "—" : `${decimal(value)}%`;
}
export function formatDurationHours(hours: number | null): string {
  if (hours === null) {
    return "Pending";
  }
  const totalMinutes = Math.round(hours * 60);
  const wholeHours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return [
    wholeHours > 0 ? `${wholeHours}h` : null,
    minutes > 0 || wholeHours === 0 ? `${minutes}m` : null,
  ]
    .filter(Boolean)
    .join(" ");
}
export function dimensionText(values: Record<string, string>) {
  return `${values.length || "—"} × ${values.width || "—"}${values.height ? ` × ${values.height}` : ""} cm`;
}
export function getDressedPieces(records: FactoryRecords) {
  return getCurrentDressedPieces(records);
}
export function getFieldOptions(
  field: OperationField,
  records: FactoryRecords,
  master: MasterData
): string[] {
  if (field.master) {
    return master[field.master].map((record) => record.id);
  }
  if (field.source === "pieces") {
    return getDressedPieces(records)
      .filter((piece) => !records.sawing.some((job) => job.operation?.values.piece === piece.id))
      .map((piece) => piece.id);
  }
  if (field.source === "dressing") {
    return [
      ...getFieldOptions({ ...field, source: "blocks" }, records, master),
      ...getFieldOptions({ ...field, source: "pieces" }, records, master),
    ];
  }
  if (field.source === "blocks") {
    return [
      ...new Set(records.receiving.flatMap((record) => record.operation?.selectedIds ?? [])),
    ].filter((id) => !records.pieces.some((job) => job.operation?.values.block === id));
  }
  if (field.source) {
    return records[field.source]
      .filter((record) => record.status === "Available")
      .map((record) => record.id);
  }
  return [...(field.options ?? [])];
}

/**
 * The next block code for a quarry and marking date. `highestSerial` replaces the scan of the
 * loaded blocks, so a form that read only the highest serial per quarry and year still numbers
 * the next block exactly.
 */
export function getNextBlockCode(
  quarryId: string,
  marked: string,
  records: FactoryRecords,
  offset: number,
  master: MasterData,
  highestSerial?: number
) {
  const quarry = findMaster("quarries", quarryId, master);
  if (!quarry) {
    return "";
  }
  return getNextBlockCodeForQuarry({
    abbreviation: quarry.abbreviation ?? "",
    highestSerial,
    marked,
    offset,
    records,
    values: quarry,
  });
}

function operationReferences(section: FactorySectionId, records: FactoryRecords): string[] {
  const references = records[section].map((record) => record.id);
  if (section === "sales") {
    // Consolidated legacy sale numbers remain reserved for audit references.
    references.push(
      ...records.bookings.flatMap((booking) =>
        booking.dispatches.map((dispatch) => dispatch.legacySaleId ?? dispatch.saleId)
      )
    );
  }
  return references;
}

export interface FactoryDraftSeed {
  /** Replaces the reference the loaded records would number (`PRC-80`, the next block code). */
  reference?: string;
  /** Replaces a picker's default, e.g. the processing stage the next entry continues. */
  values?: Record<string, string>;
}

const operationPrefixes: Record<FactorySectionId, string> = {
  blocks: "BLK",
  lots: "LOT",
  pieces: "DRS",
  processing: "PRC",
  receiving: "RCV",
  sales: "SAL",
  sawing: "SAW",
  slabs: "SLB",
};

function nextOperationReference(section: FactorySectionId, records: FactoryRecords): string {
  const prefix = operationPrefixes[section];
  const references = operationReferences(section, records);
  let sequence =
    references.reduce((highest, reference) => {
      const serial = reference.startsWith(`${prefix}-`)
        ? Number(reference.slice(prefix.length + 1))
        : 0;
      return Math.max(highest, Number.isFinite(serial) ? serial : 0);
    }, 0) + 1;
  let id = `${prefix}-${sequence}`;
  while (references.includes(id)) {
    sequence += 1;
    id = `${prefix}-${sequence}`;
  }
  return id;
}

export function newFactoryDraft(
  section: FactorySectionId,
  records: FactoryRecords,
  master: MasterData
): FactoryDraft {
  return newFactoryDraftFromSeed(section, records, master);
}

const previousProcessingStages: Record<string, string> = {
  Curing: "Grinding",
  Grinding: "Sawn",
  Polishing: "Curing",
};

/**
 * The picks a new record must make itself: the first master row or source record is not a
 * default for a quarry, carrier, machine, block or piece.
 */
const choiceFieldKeys: Partial<Record<FactorySectionId, readonly string[]>> = {
  blocks: ["quarry"],
  pieces: ["block"],
  processing: ["machine"],
  receiving: ["carrier", "quarry"],
  sawing: ["machine", "piece"],
};

/** The only colour a quarry offers, or none: a pick the user must make when there are several. */
export function getSingleQuarryColour(quarryId: string, master: MasterData): string {
  const colours = getQuarryColourIds(quarryId, master);
  return colours.length === 1 ? colours[0] : "";
}

/** The display text for a draft's master reference, or an empty string when it has none. */
export function draftLabel(draft: FactoryDraft, key: string): string {
  return draft.labels?.[key] ?? "";
}

/**
 * A draft's label map with `key` set to `label`; a cleared reference drops its label and an empty
 * map becomes absent, so a draft saved with no reference carries no stray text.
 */
export function withDraftLabel(
  labels: Record<string, string> | undefined,
  key: string,
  value: string,
  label: string | undefined
): Record<string, string> | undefined {
  const next = { ...labels };
  if (!value) {
    delete next[key];
  } else if (label !== undefined) {
    next[key] = label;
  }
  return Object.keys(next).length > 0 ? next : undefined;
}

interface DraftDefaults {
  labels: Record<string, string>;
  values: Record<string, string>;
}

function newDraftValues(
  section: FactorySectionId,
  records: FactoryRecords,
  master: MasterData
): DraftDefaults {
  const choices = choiceFieldKeys[section] ?? [];
  const values: Record<string, string> = {};
  const labels: Record<string, string> = {};
  for (const field of getFactoryFields(section, master)) {
    const [first] = getFieldOptions(field, records, master);
    values[field.key] = choices.includes(field.key) ? "" : (first ?? "");
    if (field.master && values[field.key]) {
      labels[field.key] = getMasterLabel(field.master, values[field.key], master);
    }
    if (field.type === "date") {
      values[field.key] = format(new Date(), "yyyy-MM-dd");
    }
    if (field.type === "datetime-local") {
      values[field.key] = format(new Date(), "yyyy-MM-dd'T'HH:mm");
    }
  }
  if (section === "processing") {
    values.stage =
      PROCESSING_STAGES.find((stage) =>
        records.slabs.some(
          (slab) =>
            slab.status === "Processing" &&
            slab.operation?.values.stage === previousProcessingStages[stage]
        )
      ) ?? PROCESSING_STAGES[0];
  }
  if (section === "sawing") {
    Object.assign(values, { cutAxis: "width", kerf: "5", out: "", thickness: "20" });
  }
  if (section === "sawing" || section === "slabs") {
    values.dimensionUnit = "in";
  }
  return { labels, values };
}

/**
 * A new draft whose reference and first values come from a small read instead of the lists, so a
 * form that read only its candidates still opens on the real next reference.
 */
export function newFactoryDraftFromSeed(
  section: FactorySectionId,
  records: FactoryRecords,
  master: MasterData,
  seed: FactoryDraftSeed = {}
): FactoryDraft {
  let id = seed.reference?.trim() || nextOperationReference(section, records);
  const defaults = newDraftValues(section, records, master);
  const values = { ...defaults.values, ...seed.values };
  const labels = { ...defaults.labels };
  if (section === "blocks") {
    values.colour = seed.values?.colour ?? getSingleQuarryColour(values.quarry, master);
    const colourLabel = getQuarryColourLabel(values.quarry, values.colour, master);
    if (colourLabel) labels.colour = colourLabel;
    id =
      seed.reference?.trim() || getNextBlockCode(values.quarry, values.marked, records, 0, master);
  }
  const lines: FactoryLine[] = [];
  if (section === "pieces") {
    lines.push({ id: "piece-1", values: { height: "", length: "", width: "" } });
  }
  if (section === "processing") {
    lines.push({
      id: "stock-1",
      values: { item: "", processedArea: "" },
    });
  }
  const draft: FactoryDraft = { id, lines, selectedIds: [], values };
  if (Object.keys(labels).length > 0) draft.labels = labels;
  if (section === "processing") draft.scrapAfterProcessing = true;
  if (section === "pieces") {
    return withDressingSource(
      {
        ...draft,
        cuts: [{ id: "cut-1", values: { machine: "" } }],
      },
      values.block,
      records
    );
  }
  if (section === "sawing") {
    return withSawingSource(draft, values.piece, records);
  }
  return draft;
}

export function getPurchaseCost(block: FactoryRecord | undefined) {
  return getBlockPurchaseAmount(block?.operation?.values ?? {});
}
/** Purchase amount = price per unit × billed quantity (m³ on a CBM purchase, else one block). */
export function getBlockPurchaseAmount(values: Record<string, string>) {
  return numberValue(values, "price") * (values.unit === "CBM" ? getBilledQuantity(values) : 1);
}
/**
 * Transport charge for a receipt, in ₹: the saved applied rate, else the carrier's live rate
 * for that quarry, else 0. Never rounded here — charges are summed and only displayed at 0 dp.
 */
export function getTransportCharge(draft: FactoryDraft, records: FactoryRecords, data: MasterData) {
  const quarryId =
    draft.values.quarry ||
    records.blocks.find((block) => draft.selectedIds.includes(block.id))?.operation?.values
      .quarry ||
    "";
  return Number(
    appliedValue(draft.values, "appliedTransportRate") ??
      currentTransportRate(draft.values.carrier, quarryId, data) ??
      0
  );
}
/**
 * Transport charge per block of a receipt, in ₹: the receipt's charge split equally over the
 * blocks it received (the agreed V1 rule). Unrounded, so the shares sum to the charge.
 */
export function getTransportShare(
  receipt: FactoryDraft,
  records: FactoryRecords,
  data: MasterData
): number {
  const blocks = receipt.selectedIds.length;
  return blocks > 0 ? getTransportCharge(receipt, records, data) / blocks : 0;
}
/**
 * Sawing figures for a draft: output area (sq. ft., unrounded), sawing cost (₹ = area × the
 * job's per-sq-ft tariffs, unrounded), slab count, elapsed hours (null while IN/OUT are not a
 * positive interval) and the ideal slab count the count is validated against.
 */
export function getSawingTotals(draft: FactoryDraft, records: FactoryRecords, data: MasterData) {
  const piece = getSawingInput(draft, records);
  const elapsedHours =
    (Date.parse(`${draft.values.out}Z`) - Date.parse(`${draft.values.in}Z`)) /
    MILLISECONDS_PER_HOUR;
  const hours = Number.isFinite(elapsedHours) && elapsedHours > 0 ? elapsedHours : null;
  const ideal = idealSlabCount(
    piece?.values[getSawingCutAxis(draft.values)],
    draft.values.thickness,
    draft.values.kerf
  );
  const count = sawingSlabCount(draft);
  const area = sawingOutputArea(draft);
  const rates = sawingRates(draft.values, data);
  return { area, cost: area * rates.area, count, hours, ideal };
}
/**
 * Processing cost in ₹ = Σ consumable rate × consumed area over the entry's rows. Unrounded;
 * it is split equally over the processed slabs later, so the shares sum to the total.
 */
export function absorptionCost(draft: FactoryDraft, data: MasterData) {
  return draft.lines.reduce(
    (total, line) => total + stockRate(line, data).rate * numberValue(line.values, "processedArea"),
    0
  );
}

/**
 * Per-slab shares of the dressing, purchase, sawing and transport costs of a sawing job, in ₹.
 * Each source cost is divided by the job's slab count (the agreed V1 rule). Unrounded, so the
 * per-slab shares add back to the job costs.
 */
export function getSawingSlabCosts(draft: FactoryDraft, records: FactoryRecords, data: MasterData) {
  const totals = getCompletedSawingTotals(draft, records, data);
  const piece = getSawingInput(draft, records);
  if (!piece) {
    throw new Error("The source piece no longer exists.");
  }
  const costs = getDressedPieceCosts(records, piece.dressingId, piece.id, data);
  return {
    dressing: costs.dressing / totals.count,
    purchase: costs.purchase / totals.count,
    sawing: totals.cost / totals.count,
    transport: costs.transport / totals.count,
  };
}

export function getSelectedSlabs(draft: FactoryDraft, records: FactoryRecords) {
  return records.slabs.filter((slab) => draft.selectedIds.includes(slab.id));
}
function slabsArea(slabs: FactoryRecord[]) {
  return slabs.reduce((sum, slab) => sum + slabArea(slab.operation?.values ?? {}), 0);
}
/** Output area of the processed slabs in sq. ft. = Σ unrounded slab area, unrounded. */
export function getSelectedSlabsArea(draft: FactoryDraft, records: FactoryRecords) {
  const processed = new Set(processedSlabIds(draft));
  return slabsArea(getSelectedSlabs(draft, records).filter((slab) => processed.has(slab.id)));
}
/**
 * Lot/inventory totals: count of the selected non-scrapped slabs, their area in sq. ft. (Σ
 * unrounded slab area), their summed cost in ₹ and the average ₹ per sq. ft. Unrounded.
 */
export function getInventoryTotals(draft: FactoryDraft, records: FactoryRecords) {
  const slabs = getSelectedSlabs(draft, records).filter((slab) => slab.status !== "Scrapped");
  const area = slabsArea(slabs);
  const cost = slabs.reduce(
    (sum, slab) => sum + numberValue(slab.operation?.values ?? {}, "cost"),
    0
  );
  return { area, average: area > 0 ? cost / area : 0, cost, count: slabs.length };
}

/**
 * The allowance % a line falls back to: 0 for a billed-area sale (the measured area is already
 * final), else the allowance stored on the sale.
 */
function saleFallbackAllowance(draft: FactoryDraft): number {
  return draft.salePricing === "billed-area" ? 0 : numberValue(draft.values, "allowance");
}

/** Historical sale lines may omit these keys despite the record type. */
function optionalLineValues(line: FactoryLine): Record<string, string | undefined> {
  return line.values;
}

/** A line's billed area after its allowance, in sq. ft., unrounded. */
function chargeableLineArea(draft: FactoryDraft, line: FactoryLine): number {
  const allowance = Number(
    optionalLineValues(line).chargeableAllowance ?? saleFallbackAllowance(draft)
  );
  return numberValue(line.values, "billed") * (1 - allowance / 100);
}

/** A line's revenue in ₹: billed area × its selling rate, less its allowance. Unrounded. */
function lineRevenue(draft: FactoryDraft, line: FactoryLine): number {
  const optional = optionalLineValues(line);
  const price = Number(optional.sellingPrice ?? draft.lotPrices?.[line.values.lot] ?? 0);
  const allowance = Number(optional.saleAllowance ?? saleFallbackAllowance(draft));
  return numberValue(line.values, "billed") * price * (1 - allowance / 100);
}

/**
 * Difference % = (billed − actual) ÷ actual × 100: the allowance seen from the billed side.
 * Null/zero areas only occur on an unvalidated draft, where the whole shortfall stays visible.
 */
function differencePercent(actual: number, billed: number): number {
  const allowance = getSaleAllowance(actual, billed);
  if (allowance !== null) {
    return -allowance;
  }
  return actual > 0 ? ((billed - actual) / actual) * 100 : 0;
}

/**
 * Sale totals. Actual and billed are the summed line areas in sq. ft.; chargeable is billed area
 * less each line's allowance; revenue is billed area × selling rate (per line for a lot sale,
 * else billed × the sale price) and net is revenue − allocated cost. Allowance % is
 * (actual − billed) ÷ actual × 100; difference % is its negation, (billed − actual) ÷ actual × 100.
 * Nothing here is rounded.
 */
export function getSalesTotals(draft: FactoryDraft, records: FactoryRecords) {
  const lines = draft.lines.filter((line) => draft.selectedIds.includes(line.id));
  const actual = lines.reduce((sum, line) => sum + numberValue(line.values, "actual"), 0);
  const billed = lines.reduce((sum, line) => sum + numberValue(line.values, "billed"), 0);
  // Historical sales keep their stored allowance; a billed-area sale is measured, so its
  // allowance is derived from the two areas instead.
  const storedAllowance =
    draft.salePricing === "billed-area" ? null : numberValue(draft.values, "allowance");
  const chargeable = lines.reduce((sum, line) => sum + chargeableLineArea(draft, line), 0);
  const revenue = draft.lotIds
    ? lines.reduce((sum, line) => sum + lineRevenue(draft, line), 0)
    : billed * numberValue(draft.values, "price");
  const cost = getSaleAllocatedCost(draft, records);
  return {
    actual,
    allowance: storedAllowance ?? getSaleAllowance(actual, billed),
    billed,
    chargeable,
    count: lines.length,
    difference: differencePercent(actual, billed),
    net: revenue - cost,
    revenue,
  };
}

/** Frozen cost of a sold slab in ₹: the line's allocated cost, else the slab's current cost. */
function getSaleAllocatedCost(draft: FactoryDraft, records: FactoryRecords): number {
  return draft.selectedIds.reduce((sum, id) => {
    const line = draft.lines.find((item) => item.id === id);
    const slab = records.slabs.find((item) => item.id === id);
    return sum + Number(line?.values.allocatedCost ?? slab?.operation?.values.cost ?? 0);
  }, 0);
}

function blockPurchaseSummary(draft: FactoryDraft, records: FactoryRecords): [string, string][] {
  const v = draft.values;
  const received = getReceivedBlockLine(draft.id, records);
  const measured = received && hasBlockDimensions(received.values);
  return [
    ["Purchase batch", draft.purchaseId ?? "—"],
    ["Billed quantity", v.unit === "CBM" ? `${decimal(getBilledQuantity(v), 3)} m³` : "—"],
    ["Actual dimensions", receivedDimensionsText(received)],
    ["Actual received volume", receivedVolumeText(received)],
    [
      "Quantity variance",
      measured && v.unit === "CBM"
        ? `${decimal(volume(received.values) - getBilledQuantity(v), 3)} m³${received.values.legacyDimensions === "true" ? " · Legacy dimensions" : ""}`
        : "—",
    ],
    ["Unit", v.unit],
    ["Price / unit", `${money(numberValue(v, "price"))} / ${v.unit === "CBM" ? "m³" : "block"}`],
    ["Purchase cost", money(getBlockPurchaseAmount(v))],
  ];
}

export function getReceivingVolumeText(draft: FactoryDraft, records: FactoryRecords): string {
  const lines = getReceivingBlockLines(draft, records);
  const measured = lines.length > 0 && lines.every((line) => hasBlockDimensions(line.values));
  if (!measured) {
    return "Pending measurement";
  }
  return `${decimal(
    lines.reduce((sum, line) => sum + volume(line.values), 0),
    3
  )} m³${lines.some((line) => line.values.legacyDimensions === "true") ? " · Includes legacy dimensions" : ""}`;
}

function receivingSummary(
  draft: FactoryDraft,
  records: FactoryRecords,
  data: MasterData
): [string, string][] {
  return [
    ["Block codes", draft.selectedIds.join(", ")],
    ["Source quarry", draftLabel(draft, "quarry")],
    ["Received date + time", formatDisplayDateTime(draft.values.received)],
    ["Actual received volume", getReceivingVolumeText(draft, records)],
    ["Transport charge", money(getTransportCharge(draft, records, data))],
  ];
}

function dressingSummary(
  draft: FactoryDraft,
  records: FactoryRecords,
  data: MasterData
): [string, string][] {
  const received = getReceivedBlockLine(getRootBlockCode(draft.values.block), records);
  const input = getDressingInput(draft, records);
  const original = volume(input?.values ?? {});
  const output = draft.lines.reduce((sum, line) => sum + volume(line.values), 0);
  return [
    ["Parent block", getRootBlockCode(draft.values.block)],
    ["Input piece", draft.inputDressingId ? draft.values.block : "—"],
    ["Input dressing", draft.inputDressingId || "—"],
    ["Original dimensions", receivedDimensionsText(received)],
    ["Input dimensions", receivedDimensionsText(input)],
    ["Machine", getDressingMachines(draft)],
    ["Cuts", String(getDressingCuts(draft).length)],
    ["Output pieces", String(draft.lines.length)],
    ["Original volume", `${decimal(volume(received?.values ?? {}), 3)} m³`],
    ["Input volume", `${decimal(original, 3)} m³`],
    ["Dressed volume", `${decimal(output, 3)} m³`],
    [
      "Dressing wastage",
      `${decimal(Math.max(0, original - output), 3)} m³ · ${decimal(original > 0 ? ((original - output) / original) * 100 : 0)}%`,
    ],
    ["Dressing cost", money(getDressingCost(draft, data))],
  ];
}

export function wastageText(wastage: number, inputVolume: number): string {
  const loss = Math.abs(wastage) <= VOLUME_TOLERANCE_CUBIC_METRES ? 0 : wastage;
  return `${decimal(loss, 3)} m³ · ${decimal(inputVolume > 0 ? (loss / inputVolume) * 100 : 0)}%`;
}

function slabSummary(draft: FactoryDraft, records: FactoryRecords): [string, string][] {
  const source = getSlabSawingSource(draft, records);
  const sourceDimensions = source
    ? slabSourceDimensions(source.piece.values, source.job.values)
    : {};
  const fullFaceVolume = slabVolume({ ...sourceDimensions, thickness: draft.values.thickness });
  return [
    ["Slab dimensions", slabDimensionText(draft.values)],
    ["Source slab dimensions", slabDimensionText(sourceDimensions)],
    ["Source quarry", draftLabel(draft, "quarry") || draft.values.quarry],
    ["Source piece", draft.values.piece],
    ["Area", `${decimal(slabArea(draft.values))} sq. ft.`],
    ["Slab volume", `${decimal(slabVolume(draft.values), 3)} m³`],
    ["Dimensional wastage", wastageText(fullFaceVolume - slabVolume(draft.values), fullFaceVolume)],
    ["Accumulated cost", money(numberValue(draft.values, "cost"))],
  ];
}

function inventorySourceQuarry(draft: FactoryDraft, records: FactoryRecords): string {
  const quarries = new Set(
    getSelectedSlabs(draft, records).map((slab) => slab.operation?.values.quarry)
  );
  return (
    [...quarries].join(", ") ||
    draft.values.emptyQuarry ||
    records.blocks.find((block) => block.id === draft.values.transferBlock)?.party ||
    "—"
  );
}

/** A customer as the sales summary names it: the root passes its booking customers. */
export interface SaleCustomerName {
  id: string;
  name: string;
}

function previewSaleCustomers(data: MasterData): SaleCustomerName[] {
  return data.customers.map((customer) => ({ id: customer.id, name: customer.values.name }));
}

function saleCustomerNameFrom(draft: FactoryDraft, customers: readonly SaleCustomerName[]): string {
  if (draft.customerId) {
    return (
      customers.find((customer) => customer.id === draft.customerId)?.name ?? "Customer unavailable"
    );
  }
  return draft.customers?.join(", ") ?? "";
}

export function operationSummary(
  section: FactorySectionId,
  draft: FactoryDraft,
  records: FactoryRecords,
  data: MasterData,
  customers: readonly SaleCustomerName[] = previewSaleCustomers(data)
): [string, string][] {
  const v = draft.values;
  switch (section) {
    case "blocks":
      return blockPurchaseSummary(draft, records);
    case "receiving":
      return receivingSummary(draft, records, data);
    case "pieces":
      return dressingSummary(draft, records, data);
    case "sawing": {
      const totals = getSawingTotals(draft, records, data);
      const material = getSawingWastage(draft, records);
      const rates = sawingRates(v, data);
      const source = getSawingInput(draft, records);
      return [
        ["Dressed piece", v.piece],
        ["Block dimensions", dimensionText(source?.values ?? {})],
        [
          "Source slab dimensions",
          slabDimensionText(slabSourceDimensions(source?.values ?? {}, v)),
        ],
        ["Machine", draftLabel(draft, "machine")],
        ["Thickness", `${v.thickness} mm`],
        [
          "Slab dimensions",
          draft.sawingRanges
            ?.map((range) => `${range.from}–${range.to}: ${slabDimensionText({ ...v, ...range })}`)
            .join("; ") || slabDimensionText(v),
        ],
        ["Output / ideal", `${totals.count} / ${pluralize(totals.ideal, "slab")}`],
        ["Duration", formatDurationHours(totals.hours)],
        ["Output area", `${decimal(totals.area)} sq. ft.`],
        ["Input volume", `${decimal(material.inputVolume, 3)} m³`],
        ["Output volume", `${decimal(material.outputVolume, 3)} m³`],
        ["Dimensional wastage", wastageText(material.dimensionalWastage, material.inputVolume)],
        ["Other sawing loss", wastageText(material.otherLoss, material.inputVolume)],
        ["Sawing wastage", wastageText(material.wastage, material.inputVolume)],
        ["Sawing tariff", `${money(rates.area)} / sq. ft.`],
        ["Sawing cost", money(totals.cost)],
      ];
    }
    case "processing":
      return [
        ["Slab UINs", draft.selectedIds.join(", ")],
        ["Good slabs", String(successfulSlabIds(draft).length)],
        ["Scrapped slabs", String(draft.scrappedIds?.length ?? 0)],
        ["Process stage", v.stage],
        [
          "Consumables",
          draft.lines
            .map(
              (line) =>
                `${line.labels?.item ?? ""}: ${line.values.processedArea || "—"} ${stockRate(line, data).unit}`
            )
            .join("; "),
        ],
        ["Processing cost", money(absorptionCost(draft, data), 2)],
      ];
    case "lots": {
      const totals = getInventoryTotals(draft, records);
      const unsold = getSelectedSlabs(draft, records).filter(
        (slab) => slab.status !== "Sold" && slab.status !== "Scrapped"
      );
      const reserved = unsold.filter((slab) => slabIsReserved(records, slab.id)).length;
      return [
        ["Lot Name", (v.lotName || "").trim() ? v.lotName : "—"],
        ["Source quarry", inventorySourceQuarry(draft, records)],
        ["Total slabs", String(totals.count)],
        ["Available slabs", String(unsold.length - reserved)],
        ["Reserved slabs", String(reserved)],
        ["Cumulative sq. ft.", decimal(totals.area)],
        ["Quoted price / sq. ft.", formatQuotedPrice(v.quotedPrice)],
        ["Avg. cost / sq. ft.", money(totals.average, 2)],
        ["Production cost", money(totals.cost, 2)],
        ["Slab UINs", draft.selectedIds.join(", ")],
      ];
    }
    case "sales": {
      const totals = getSalesTotals(draft, records);
      const hasPrice = Object.hasOwn(v, "price") && v.price.trim().length > 0;
      return [
        [saleCustomerLabel(draft), saleCustomerNameFrom(draft, customers)],
        ...(draft.values.booking
          ? ([
              ["Sale booking", draft.values.booking],
              [
                "Lots",
                (draft.lotIds ?? [])
                  .map((id) => {
                    const name = records.lots.find((lot) => lot.id === id)?.operation?.values
                      .lotName;
                    return `${formatFactoryCode(id)}${name ? ` · ${name}` : ""}`;
                  })
                  .join(", "),
              ],
              ["Allowance", formatSaleAllowance(totals.allowance)],
              ["Chargeable sq. ft.", decimal(totals.chargeable)],
            ] as [string, string][])
          : []),
        ["Pieces selected", String(totals.count)],
        ["Actual sq. ft.", decimal(totals.actual)],
        ["Billed sq. ft.", decimal(totals.billed)],
        ["Difference", `${totals.difference >= 0 ? "+" : ""}${decimal(totals.difference)}%`],
        ["Sale price / sq. ft.", hasPrice ? money(numberValue(v, "price")) : "Pending pricing"],
        ["Sale total", hasPrice ? money(totals.revenue) : "Pending pricing"],
        ["Allocated cost", money(getSaleAllocatedCost(draft, records))],
        ["Net earnings", hasPrice ? money(totals.net) : "Pending pricing"],
      ];
    }
    default:
      return slabSummary(draft, records);
  }
}

export function selectableRecords(
  section: FactorySectionId,
  draft: FactoryDraft,
  records: FactoryRecords
) {
  if (section === "receiving") {
    return records.blocks.filter(
      (record) =>
        (record.operation?.values.quarry === draft.values.quarry && record.status === "Marked") ||
        draft.selectedIds.includes(record.id)
    );
  }
  if (section === "sales") {
    const lotIds = draft.lotIds ?? [draft.values.lot];
    const members = new Set(
      records.lots
        .filter((lot) => lotIds.includes(lot.id))
        .flatMap((lot) => lot.operation?.selectedIds ?? [])
    );
    return records.slabs.filter(
      (slab) =>
        (members.has(slab.id) &&
          !slabIsReserved(records, slab.id) &&
          slab.status !== "Sold" &&
          slab.status !== "Scrapped") ||
        draft.selectedIds.includes(slab.id)
    );
  }
  if (section === "lots") {
    const eligible = new Set(getUnallocatedPolishedSlabs(records).map((slab) => slab.id));
    return records.slabs.filter(
      (slab) => eligible.has(slab.id) || draft.selectedIds.includes(slab.id)
    );
  }
  const previous: Record<string, string> = {
    Curing: "Grinding",
    Grinding: "Sawn",
    Polishing: "Curing",
  };
  return records.slabs.filter(
    (slab) =>
      (slab.operation?.values.stage === previous[draft.values.stage] &&
        slab.status === "Processing") ||
      draft.selectedIds.includes(slab.id)
  );
}

function canKeepEmptyLot(
  draft: FactoryDraft,
  records: FactoryRecords,
  editingId: string | undefined,
  context: "entry" | "history"
): boolean {
  const hasEmptyHistory =
    draft.values.emptiedByTransfer === "true" || Boolean(draft.values.transferBlock);
  if (!hasEmptyHistory) return false;
  if (context === "history") return true;
  const saved = records.lots.find((lot) => lot.id === editingId)?.operation;
  return saved?.values.emptiedByTransfer === "true" || Boolean(saved?.values.transferBlock);
}

function validateSelectionSyntax(
  section: FactorySectionId,
  selectedIds: string[],
  isEmptiedLot: boolean
): string | null {
  if (section === "processing") {
    const selection = processingSelectionSchema.safeParse({ selectedIds });
    return selection.success ? null : (selection.error.issues[0]?.message ?? "Invalid selection.");
  }
  if (
    ["receiving", "lots", "sales"].includes(section) &&
    selectedIds.length === 0 &&
    !isEmptiedLot
  ) {
    return "Select at least one block or slab.";
  }
  if (new Set(selectedIds).size !== selectedIds.length) {
    return "Each block or slab can only be selected once.";
  }
  return null;
}

function validateDressingCuts(draft: FactoryDraft, master: MasterData): string | null {
  const cuts = getDressingCuts(draft);
  if (cuts.length === 0 || new Set(cuts.map((cut) => cut.id)).size !== cuts.length) {
    return "Add at least one cut with a unique row.";
  }
  for (const cut of cuts) {
    if (appliedValue(cut.values, "cutCountInput") !== undefined) {
      return "Enter a positive whole number of cuts for each machine.";
    }
    if (!findMaster("dressing", cut.values.machine, master)) {
      return "Select a dressing machine for every cut.";
    }
    const rate = appliedValue(cut.values, "appliedCutRate");
    if (!dressingSavedCutRateSchema.safeParse(rate).success) {
      return "Each cut must have a valid saved rate.";
    }
  }
  if (!Number.isFinite(getDressingCost(draft, master))) {
    return "The dressing cost is too large.";
  }
  return null;
}

function validateSawingRanges(
  draft: FactoryDraft,
  piece: Record<string, string>,
  count: number
): string | null {
  if (!draft.sawingRanges) return null;
  let nextSerial = 1;
  for (const range of draft.sawingRanges) {
    const from = Number(range.from);
    const to = Number(range.to);
    if (
      !(Number.isInteger(from) && Number.isInteger(to)) ||
      from !== nextSerial ||
      to < from ||
      to > count
    ) {
      return "Slab ranges must cover every slab in order without gaps or overlaps.";
    }
    if (
      ![range.length, range.width].every(
        (value) => value.trim() && Number.isFinite(Number(value)) && Number(value) > 0
      )
    ) {
      return "Enter positive length and height for every slab range.";
    }
    if (slabExceedsPiece({ ...draft.values, ...range }, piece, draft.values)) {
      return "Slab dimensions cannot exceed the dressed piece dimensions.";
    }
    nextSerial = to + 1;
  }
  return nextSerial === count + 1
    ? null
    : "Slab ranges must cover every slab in order without gaps or overlaps.";
}

function validateProcessingScrapArea(draft: FactoryDraft, records: FactoryRecords): string | null {
  if (!draft.scrappedIds?.length) return null;
  const expectedArea = getSelectedSlabsArea(draft, records);
  if (
    draft.lines.some(
      (line) => Math.abs(numberValue(line.values, "processedArea") - expectedArea) > 0.011
    )
  ) {
    return draft.scrapAfterProcessing === false
      ? "This legacy entry's consumable area must cover only the surviving good slabs."
      : "Consumable area must cover all selected slabs, including those scrapped after processing.";
  }
  return null;
}

function validateSale(draft: FactoryDraft, allowLegacyCustomers: boolean, master: MasterData) {
  const customerError = validateSaleCustomer(draft, master.customers, allowLegacyCustomers);
  if (customerError) {
    return customerError;
  }
  if (
    draft.selectedIds.some(
      (id) =>
        !draft.lines.some(
          (line) =>
            line.id === id &&
            numberValue(line.values, "actual") > 0 &&
            numberValue(line.values, "billed") > 0
        )
    )
  ) {
    return "Enter positive actual and billed measurements for every selected slab.";
  }
  return null;
}

const referencePattern = /^[A-Za-z0-9][A-Za-z0-9/-]*$/;

function validateBlockPurchase(
  draft: FactoryDraft,
  context: "entry" | "history",
  master: MasterData
): string | null {
  let billedQuantity = 1;
  if (draft.values.unit === "CBM") {
    const quantity = purchaseBilledQuantitySchema.safeParse(
      context === "history"
        ? String(getBilledQuantity(draft.values))
        : draft.values.billedQuantity || ""
    );
    if (!quantity.success) {
      return quantity.error.issues[0]?.message ?? "Enter a valid positive billed quantity (m³).";
    }
    billedQuantity = quantity.data;
  }
  if (!Number.isFinite(numberValue(draft.values, "price") * billedQuantity)) {
    return "The purchase amount is too large. Check the billed quantity and price.";
  }
  if (!getQuarryColourIds(draft.values.quarry, master).includes(draft.values.colour)) {
    return "Select a colour belonging to the selected quarry.";
  }
  const quarry = findMaster("quarries", draft.values.quarry, master);
  const [abbreviation, serial, year] = draft.id.split("-");
  if (
    abbreviation !== quarry?.abbreviation ||
    !Number.isSafeInteger(Number(serial)) ||
    Number(serial) <= 0 ||
    year !== draft.values.marked.slice(2, 4)
  ) {
    return "The block code must match its quarry, serial number, and marking year.";
  }
  return null;
}

function validateReceiving(
  draft: FactoryDraft,
  records: FactoryRecords,
  context: "entry" | "history"
): string | null {
  const lines =
    context === "history" && draft.lines.length === 0
      ? getReceivingBlockLines(draft, records)
      : draft.lines;
  if (
    lines.length !== draft.selectedIds.length ||
    new Set(lines.map((line) => line.id)).size !== lines.length ||
    lines.some((line) => !draft.selectedIds.includes(line.id))
  ) {
    return "Enter actual dimensions for every selected block.";
  }
  let totalVolume = 0;
  for (const line of lines) {
    const parsedDimensions = positiveCentimetreDimensionsSchema.safeParse(line.values);
    if (!parsedDimensions.success) {
      return `${formatFactoryCode(line.id)}: Enter valid positive actual length, width, and height.`;
    }
    const { length, width, height } = parsedDimensions.data;
    totalVolume += (length * width * height) / CUBIC_CENTIMETRES_PER_CUBIC_METRE;
  }
  return Number.isFinite(totalVolume)
    ? null
    : "The received volume is too large. Check the actual dimensions.";
}

// Numbering rules only gate new blocks. Replay and edits of saved blocks keep
// validating against their own quarry, serial, and year.
function validateNewBlockNumbering(
  draft: FactoryDraft,
  section: FactorySectionId,
  context: "entry" | "history",
  editingId: string | undefined,
  master: MasterData
): string | null {
  if (section !== "blocks" || context !== "entry" || editingId !== undefined) {
    return null;
  }
  const quarry = findMaster("quarries", draft.values.quarry, master);
  const numberingError = quarry ? validateBlockNumberingConfig(quarry) : null;
  if (numberingError) {
    return numberingError;
  }
  if (draft.values.quarry && draft.values.marked && !draft.id.trim()) {
    return "The next block number is unavailable. Check the quarry's starting block number and opening marking year.";
  }
  const config = quarry ? getBlockNumberingConfig(quarry) : { status: "legacy" as const };
  if (config.status === "configured") {
    const [, serialText, yearCode] = draft.id.trim().split("-");
    const serial = Number(serialText);
    const configuredYearCode = String(config.year % 100).padStart(2, "0");
    // A batch passes its generated codes one by one, so this must not require the
    // code to be the exact next number; it only rejects codes below the opening start.
    if (
      yearCode === configuredYearCode &&
      Number.isSafeInteger(serial) &&
      serial < config.startNumber
    ) {
      return `The first block number for ${config.year} is ${config.startNumber}. Use that number or a later generated number.`;
    }
  }
  return null;
}

/**
 * The form-local path: the checks that depend only on the draft, master data, or the source
 * records the form carried in its `context`. Every rule that compares the draft with other
 * records is the server's — it raises the same message (`check_receipt_selection`,
 * `validate_dressing_entry`, `check_sawing_shape`, `validate_processing_entry`,
 * `validate_lot_payload`) and the refusal reaches the form's error slot through `ApiError`.
 *
 * A check is skipped only when the context does not carry the record it needs; anything the
 * draft itself can answer is still reported before sending.
 */
export function validateFactoryDraftLocal(
  section: FactorySectionId,
  draft: FactoryDraft,
  context: FactoryFormContext,
  master: MasterData,
  mode: "entry" | "history" = "entry",
  editingId?: string
): string | null {
  const { records } = context;
  const numberingError = validateNewBlockNumbering(draft, section, mode, editingId, master);
  if (numberingError) {
    return numberingError;
  }
  // A block's code is unresolved until its quarry is picked; the field rule reports that.
  const codeResolved = !(section === "blocks" && !draft.values.quarry);
  if (codeResolved && !referencePattern.test(draft.id.trim())) {
    return "Use letters, numbers, and hyphens for the reference.";
  }
  const generalError =
    validateOperationFieldsLocal(section, draft, master) ??
    validateSelectionLocal(section, draft, records, editingId, mode, master);
  if (generalError) {
    return generalError;
  }
  switch (section) {
    case "blocks":
      return validateBlockPurchase(draft, mode, master);
    case "receiving":
      return validateReceiving(draft, records, mode);
    case "slabs":
      return validateSlabsLocal(draft, records);
    case "pieces":
      return validateDressingLocal(draft, records, master);
    case "sawing":
      return validateSawingLocal(draft, records, master);
    case "processing":
      return validateProcessingLocal(draft, records, master);
    case "sales":
      return validateSale(draft, mode === "history", master);
    // A lot's membership, reservation and finalized-period rules compare it with other lots,
    // slabs and bookings, so `validate_lot_payload` owns them.
    default:
      return null;
  }
}

/** Field rules that need master data only; a `source` field's candidates are other records. */
function validateOperationFieldsLocal(
  section: FactorySectionId,
  draft: FactoryDraft,
  master: MasterData
): string | null {
  for (const field of getFactoryFields(section, master)) {
    if (
      section === "sawing" &&
      draft.sawingRanges &&
      ["length", "width", "count"].includes(field.key)
    ) {
      continue;
    }
    if (section === "blocks" && field.key === "billedQuantity") {
      continue;
    }
    const error = validateOperationFieldValue(
      field,
      draft.values[field.key] ?? "",
      (section === "blocks" ? purchaseFieldSchema(field.key) : undefined) ??
        factoryFieldSchema(field),
      master
    );
    if (error) {
      return error;
    }
  }
  return null;
}

function validateOperationFieldValue(
  field: OperationField,
  value: string,
  schema:
    | ReturnType<typeof factoryFieldSchema>
    | NonNullable<ReturnType<typeof purchaseFieldSchema>>,
  master: MasterData
): string | null {
  const result = schema.safeParse(value);
  if (!result.success) {
    return result.error.issues[0]?.message ?? "Invalid field.";
  }
  const validatedValue = result.data;
  if (!validatedValue.trim() && field.optional) {
    return null;
  }
  if (!(field.options || field.master) || field.optional) {
    return null;
  }
  const options = field.master
    ? master[field.master].map((record) => record.id)
    : (field.options ?? []);
  return options.includes(validatedValue)
    ? null
    : `Select an available ${field.label.toLowerCase()}.`;
}

/**
 * The selection rules the draft answers alone. Eligibility (an unreceived block, a slab at the
 * previous stage, an unallocated polished slab) and the one-quarry-per-receipt rule are the
 * server's; the transport tariff is master data, so it stays here.
 */
function validateSelectionLocal(
  section: FactorySectionId,
  draft: FactoryDraft,
  records: FactoryRecords,
  editingId: string | undefined,
  mode: "entry" | "history",
  master: MasterData
): string | null {
  // An edit whose own lot is not in the context may legitimately be an emptied lot; the server
  // decides that, so the browser never blocks it with the selection message.
  const savedLotMissing =
    section === "lots" &&
    editingId !== undefined &&
    !records.lots.some((record) => record.id === editingId);
  const isEmptiedLot =
    section === "lots" && (canKeepEmptyLot(draft, records, editingId, mode) || savedLotMissing);
  const syntaxError = validateSelectionSyntax(section, draft.selectedIds, isEmptiedLot);
  if (syntaxError) {
    return syntaxError;
  }
  if (
    section === "receiving" &&
    appliedValue(draft.values, "appliedTransportRate") === undefined &&
    currentTransportRate(draft.values.carrier, draft.values.quarry, master) === undefined
  ) {
    return "No transport charge is configured for this quarry and carrier.";
  }
  return null;
}

function validateSlabsLocal(draft: FactoryDraft, records: FactoryRecords): string | null {
  const source = getSlabSawingSource(draft, records);
  // Without the slab's sawing source the edit form cannot answer the volume question; the
  // server's slab write asserts the source and checks the same figures.
  if (!source) {
    return null;
  }
  if (slabExceedsPiece(draft.values, source.piece.values, source.job.values)) {
    return "Slab dimensions cannot exceed the dressed piece dimensions.";
  }
  const material = getSawingWastage(source.job, records, draft);
  if (
    !Number.isFinite(material.outputVolume) ||
    material.outputVolume > material.inputVolume + VOLUME_TOLERANCE_CUBIC_METRES
  ) {
    return "Combined slab volume cannot exceed the dressed piece volume.";
  }
  return null;
}

function validateDressingLocal(
  draft: FactoryDraft,
  records: FactoryRecords,
  master: MasterData
): string | null {
  const source = getDressingInput(draft, records);
  // An unpicked input is the draft's own gap; a picked one the form did not read is the server's
  // business (its dressing write validates the stored block or piece).
  if (!(source || draft.values.block)) {
    return "Select a measured received block or an available dressed piece.";
  }
  if (source && !hasBlockDimensions(source.values)) {
    return "Select a measured received block or an available dressed piece.";
  }
  const cutsError = validateDressingCuts(draft, master);
  if (cutsError) {
    return cutsError;
  }
  if (draft.inputDressingId && draft.inputDressingId === draft.id) {
    return "Select an earlier dressing output.";
  }
  const parent =
    draft.inputDressingId === undefined
      ? undefined
      : records.pieces.find((record) => record.id === draft.inputDressingId);
  if (
    draft.inputDressingId &&
    parent?.operation &&
    draft.inputDressingId !== draft.id &&
    Date.parse(draft.values.dressed) < Date.parse(parent.operation.values.dressed)
  ) {
    return "Re-dressing cannot be earlier than its source dressing.";
  }
  if (draft.lines.length === 0) {
    return "Add at least one dressed piece.";
  }
  if (new Set(draft.lines.map((line) => line.id)).size !== draft.lines.length) {
    return "Each output piece must have a unique identity.";
  }
  for (const line of draft.lines) {
    if (!hasBlockDimensions(line.values)) {
      return "Each piece must have valid positive dimensions.";
    }
  }
  if (
    source &&
    draft.lines.reduce((sum, line) => sum + volume(line.values), 0) > volume(source.values) + 1e-9
  ) {
    return "Combined piece volume cannot exceed the input volume.";
  }
  return null;
}

function validateSawingLocal(
  draft: FactoryDraft,
  records: FactoryRecords,
  master: MasterData
): string | null {
  if (!sawingCutAxisSchema.safeParse(draft.values).success) {
    return "Select a valid sawing cutting direction.";
  }
  const piece = getSawingInput(draft, records);
  if (
    piece &&
    !getDressedPieces(records).some(
      (item) => item.id === piece.id && item.dressingId === piece.dressingId
    )
  ) {
    // A candidate read returns the pieces still available, so a listed piece passes this;
    // a pick the read did not return is refused by the server's sawing write.
    return "Select the latest available dressed piece.";
  }
  const totals = getSawingTotals(draft, records, master);
  if (totals.hours === null) {
    return "Sawing OUT must be later than Sawing IN.";
  }
  // The slab count, its ranges and the output volume all measure against the source piece.
  if (!piece) {
    return null;
  }
  if (
    !Number.isInteger(totals.count) ||
    totals.count < 1 ||
    totals.count > totals.ideal ||
    totals.count > 200
  ) {
    return `Enter a whole slab count up to ${Math.min(totals.ideal, 200)}.`;
  }
  if (!draft.sawingRanges && slabExceedsPiece(draft.values, piece.values)) {
    return "Slab dimensions cannot exceed the dressed piece dimensions.";
  }
  const rangeError = validateSawingRanges(draft, piece.values, totals.count);
  if (rangeError) {
    return rangeError;
  }
  const material = getSawingWastage(draft, records);
  if (
    !Number.isFinite(material.outputVolume) ||
    material.outputVolume > material.inputVolume + VOLUME_TOLERANCE_CUBIC_METRES
  ) {
    return "Combined slab volume cannot exceed the dressed piece volume.";
  }
  return null;
}

function validateProcessingLocal(
  draft: FactoryDraft,
  records: FactoryRecords,
  master: MasterData
): string | null {
  const scrappedIds = draft.scrappedIds ?? [];
  const scrapSelection = processingScrapSelectionSchema.safeParse({
    scrappedIds: draft.scrappedIds,
    scrapReason: draft.scrapReason,
    selectedIds: draft.selectedIds,
  });
  if (!scrapSelection.success) {
    return scrapSelection.error.issues[0]?.message ?? "Invalid scrap selection.";
  }
  if (processedSlabIds(draft).length === 0 && scrappedIds.length > 0) {
    return draft.lines.length === 0
      ? null
      : "This legacy entry scrapped all slabs without processing charges. Its consumables must remain empty.";
  }
  const eligibleIds = new Set(getProcessingConsumableIds(draft.values.stage, master.stock));
  if (eligibleIds.size === 0) {
    return "Add a consumable for this process stage in Master data first.";
  }
  if (draft.lines.length === 0) {
    return "Add at least one consumable.";
  }
  for (const line of draft.lines) {
    if (!eligibleIds.has(line.values.item)) {
      return "Select a consumable that belongs to the selected process stage.";
    }
    const row = processingConsumableRowSchema.safeParse(line);
    if (!row.success) {
      return row.error.issues[0]?.message ?? "Invalid consumable row.";
    }
  }
  if (!Number.isFinite(absorptionCost(draft, master))) {
    return "The processing cost is too large. Check the processed areas and consumable rates.";
  }
  // The expected area is the unrounded sum over the selected slabs, so the check needs their
  // rows; a selection the form did not read is the server's (`validate_processing_entry`).
  const selectedLoaded = draft.selectedIds.every((id) =>
    records.slabs.some((slab) => slab.id === id)
  );
  return selectedLoaded ? validateProcessingScrapArea(draft, records) : null;
}

function getCompletedSawingTotals(draft: FactoryDraft, records: FactoryRecords, data: MasterData) {
  const totals = getSawingTotals(draft, records, data);
  if (totals.hours === null) {
    throw new Error("Sawing OUT must be later than Sawing IN.");
  }
  return totals;
}

function generatedSerial(
  serial: number,
  codeFormat: FactoryDraft["codeFormat"],
  legacyWidth: number
): string {
  return codeFormat === "plain" ? String(serial) : String(serial).padStart(legacyWidth, "0");
}

export function dressingOutputLines(draft: FactoryDraft, records: FactoryRecords): FactoryLine[] {
  const block = getRootBlockCode(draft.values.block);
  const prefix = `${block}/`;
  let sequence = records.pieces.reduce(
    (highest, { operation }) =>
      operation && getRootBlockCode(operation.values.block) === block
        ? Math.max(highest, getDressingPieceSequence(operation))
        : highest,
    getDressingPieceSequence(draft)
  );
  return draft.lines.map((line, index) => {
    if (draft.inputDressingId && index === 0) {
      return { ...line, id: draft.values.block };
    }
    if (line.id.startsWith(prefix)) {
      return line;
    }
    sequence += 1;
    return { ...line, id: `${prefix}${generatedSerial(sequence, draft.codeFormat, 2)}` };
  });
}

export function syncPurchasedBlockStatuses(records: FactoryRecords): FactoryRecords {
  const pieces = getDressedPieces(records);
  return {
    ...records,
    blocks: records.blocks.map((block) => {
      const received = records.receiving.some((receipt) =>
        receipt.operation?.selectedIds.includes(block.id)
      );
      const output = pieces.filter((piece) => piece.block === block.id);
      const slabs = records.slabs.filter((slab) =>
        output.some((piece) => piece.id === slab.operation?.values.piece)
      );
      const fullySawn =
        output.length > 0 &&
        output.every((piece) =>
          records.sawing.some((job) => job.operation?.values.piece === piece.id)
        );
      let status: RecordStatus = received ? "Received" : "Marked";
      if (fullySawn && slabs.length > 0) {
        if (slabs.every((slab) => slab.status === "Scrapped")) {
          status = "Scrapped";
        } else if (slabs.every((slab) => slab.status === "Sold" || slab.status === "Scrapped")) {
          status = "Sold";
        } else if (
          slabs.every(
            (slab) =>
              slab.status === "In lot" || slab.status === "Sold" || slab.status === "Scrapped"
          )
        ) {
          status = "In lot";
        }
      }
      return block.status === status ? block : { ...block, status };
    }),
  };
}

export function canEditFactoryRecord(
  section: FactorySectionId,
  record: FactoryRecord,
  records: FactoryRecords
) {
  if (section === "sales" && record.operation?.values.booking) return false;
  return Boolean(record.operation) && records[section].some((item) => item.id === record.id);
}
