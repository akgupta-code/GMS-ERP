import type { FactoryRecord, RecordStatus } from "@/lib/factory/data";
import type { FactoryDraft, FactoryLine, FactoryRecords } from "@/lib/factory/factory-operations";
import { decimal, syncPurchasedBlockStatuses } from "@/lib/factory/factory-operations";
import { processedSlabIds } from "@/lib/factory/slab-scrap";
import type { DressingEntry } from "@/types/dressing";
import type { Lot, LotImages } from "@/types/lots";
import type { ProcessingEntry } from "@/types/processing";
import type { Purchase } from "@/types/purchase";
import type { Receipt } from "@/types/receipt";
import type { SaleBooking as ClientSaleBooking } from "@/types/sale-booking";
import type {
  SaleBookingPendingDispatch,
  SaleBookingSlab,
  SaleBooking as ServerSaleBooking,
  SaleBookingDispatch as ServerSaleBookingDispatch,
} from "@/types/sale-bookings";
import type { SawingJob, Slab } from "@/types/sawing";
import type { ScrapEntry } from "@/types/scrap";
import type { SlabScrapEntry } from "@/types/slab-scrap";

/** The frozen tariffs a job carries, as form values: the machine's rate and the factory's power rate. */
function jobRateValues(job: SawingJob): Record<string, string> {
  return {
    ...(job.appliedAreaRate === null ? {} : { appliedAreaRate: job.appliedAreaRate }),
    ...(job.appliedPowerRate === null || job.appliedPowerRate === undefined
      ? {}
      : { appliedPowerRate: job.appliedPowerRate }),
  };
}

/** A sawing job's flat values: identity, dates, dimensions and the two frozen tariffs. */
function jobValues(
  job: SawingJob,
  range: { length: string; width: string } | undefined,
  count: string
): Record<string, string> {
  return {
    count,
    cutAxis: job.cutAxis,
    dimensionUnit: "in",
    in: job.sawedIn,
    kerf: job.kerf,
    length: range?.length ?? "",
    machine: job.machineId,
    notes: job.notes,
    out: job.sawedOut,
    piece: job.pieceCode,
    thickness: job.thickness,
    width: range?.width ?? "",
    ...jobRateValues(job),
  };
}

/** The rows one factory read produces, in the shapes the workspaces and forms consume. */
export interface FactoryRecordMaps {
  allRecords: FactoryRecords;
  /** Purchase blocks, newest purchase first, as the shared table already expects. */
  blocks: FactoryRecord[];
  /** Lots, newest first. */
  lots: FactoryRecord[];
  /** Dressing entries, newest first. */
  pieces: FactoryRecord[];
  /** Processing entries, newest first. */
  processing: FactoryRecord[];
  /** Receipts, newest first. */
  receipts: FactoryRecord[];
  /** Sawing jobs, newest first. */
  sawing: FactoryRecord[];
  /** Slabs, newest job first and ascending serial inside a job. */
  slabs: FactoryRecord[];
}

function emptyRecords(): FactoryRecords {
  return {
    blocks: [],
    bookings: [],
    lots: [],
    pieces: [],
    processing: [],
    receiving: [],
    sales: [],
    sawing: [],
    scrap: [],
    slabs: [],
  };
}

function purchaseReference(purchaseNumber: number) {
  return `PUR-${purchaseNumber}`;
}

function receiptCode(receiptNumber: number) {
  return `RCV-${receiptNumber}`;
}

function dressingReference(dressingNumber: number) {
  return `DRS-${dressingNumber}`;
}

function sawingReference(job: SawingJob) {
  return job.sawingCode || `SAW-${job.sawingNumber}`;
}

function processingReference(entry: ProcessingEntry) {
  return entry.processingCode || `PRC-${entry.processingNumber}`;
}

function scrapReference(scrapNumber: number) {
  return `SCR-${scrapNumber}`;
}

function slabMeasurements(slab: Slab): FactoryDraft["measurements"] {
  const measurements: NonNullable<FactoryDraft["measurements"]> = {};
  if (slab.lengthOverride) measurements.length = slab.length;
  // A slab's height is stored under the shared `width` key.
  if (slab.heightOverride) measurements.width = slab.height;
  if (slab.thicknessOverride) measurements.thickness = slab.thickness;
  return Object.keys(measurements).length > 0 ? measurements : undefined;
}

/**
 * The `makeFactoryRecord` material rule for lots: the distinct member materials in
 * global slab order, an emptied lot's frozen material, else `Mixed granite`.
 */
function lotMaterial(members: FactoryRecord[], emptyMaterial: string | null): string {
  if (members.length > 0) {
    return [...new Set(members.map((slab) => slab.material))].join(", ") || "Mixed granite";
  }
  return emptyMaterial || "Mixed granite";
}

function lotReference(lotNumber: number) {
  return `LOT-${lotNumber}`;
}

function bookingReference(bookingNumber: number) {
  return `BKG-${bookingNumber}`;
}

function saleReference(saleNumber: number) {
  return `SAL-${saleNumber}`;
}

/** Stored dimensions and areas arrive as decimal text; the factory records keep them as `String(Number)`. */
function numberText(value: string): string {
  return String(Number(value));
}

/** Everything a booking's rows map against: its own lot references and whether the viewer sees money. */
interface BookingScope {
  /** False for an employee row: the server withholds every rate, price and cost. */
  adminView: boolean;
  bookingRef: string;
  lotOf: (lotId: string) => string;
  /** Empty while the booking has no sale. */
  saleRef: string;
}

function bookingScope(booking: ServerSaleBooking): BookingScope {
  const lotRefs = new Map(booking.lots.map((lot) => [lot.lotId, lotReference(lot.lotNumber)]));
  return {
    adminView: booking.lotPrices !== null,
    bookingRef: bookingReference(booking.bookingNumber),
    lotOf: (lotId) => {
      const reference = lotRefs.get(lotId);
      if (!reference) {
        throw new Error(
          `${bookingReference(booking.bookingNumber)} names a lot the server did not return.`
        );
      }
      return reference;
    },
    saleRef: booking.saleNumber === null ? "" : saleReference(booking.saleNumber),
  };
}

/** A line of a saved, proposed or dispatched selection. The slab code is the line id. */
function bookingLine(slab: SaleBookingSlab, lotOf: (lotId: string) => string): FactoryLine {
  return {
    id: slab.slabCode,
    values: {
      actual: numberText(slab.actualSqft),
      actualHeight: numberText(slab.actualHeight),
      actualLength: numberText(slab.actualLength),
      billed: numberText(slab.billedSqft),
      billedHeight: numberText(slab.billedHeight),
      billedLength: numberText(slab.billedLength),
      lot: lotOf(slab.lotId),
    },
  };
}

/** The `{ lot: rate }` map; a lot without a rate is an empty string, as the form shows it. */
function rateMap(
  rates: Record<string, string | null>,
  lotOf: (lotId: string) => string
): Record<string, string> {
  return Object.fromEntries(
    Object.entries(rates).map(([lotId, rate]) => [lotOf(lotId), rate ?? ""])
  );
}

/** Billed-area average over the lines: `revenue ÷ billed`, `0` when nothing is billed. */
function billedAverage(lines: FactoryLine[]): string {
  const billed = lines.reduce((sum, line) => sum + Number(line.values.billed), 0);
  const revenue = lines.reduce(
    (sum, line) => sum + Number(line.values.billed) * Number(line.values.sellingPrice ?? 0),
    0
  );
  return String(billed > 0 ? revenue / billed : 0);
}

/** A saved or proposed booking draft. The proposal's rates are the saved map. */
function bookingDraft(
  booking: ServerSaleBooking,
  scope: BookingScope,
  selection: SaleBookingSlab[],
  lotIds: string[],
  values: { booked: string; measurementUnit: ServerSaleBooking["measurementUnit"]; notes: string },
  customerId: string | null
): FactoryDraft {
  return {
    customerId: customerId ?? undefined,
    id: scope.bookingRef,
    lines: selection.map((slab) => bookingLine(slab, scope.lotOf)),
    lotIds: lotIds.map(scope.lotOf),
    ...(booking.lotPrices === null ? {} : { lotPrices: rateMap(booking.lotPrices, scope.lotOf) }),
    selectedIds: selection.map((slab) => slab.slabCode),
    values: { ...values },
  };
}

/** One load, a sale snapshot: frozen dimensions, rates and costs. */
function loadDraft(
  booking: ServerSaleBooking,
  load: ServerSaleBookingDispatch,
  scope: BookingScope
): FactoryDraft {
  const lines = load.slabs.map((slab): FactoryLine => {
    const line = bookingLine(slab, scope.lotOf);
    if (!scope.adminView) return line;
    return {
      ...line,
      values: {
        ...line.values,
        sellingPrice: slab.agreedRatePerSqft ?? "",
        ...(slab.allocatedCost === undefined ? {} : { allocatedCost: slab.allocatedCost }),
      },
    };
  });
  const lotIds = load.lotIds.map(scope.lotOf);
  return {
    codeFormat: "plain",
    customerId: booking.customerId,
    id: scope.saleRef,
    lines,
    lotIds,
    ...(scope.adminView
      ? {
          lotPrices: Object.fromEntries(
            lotIds.map((lotId) => [
              lotId,
              lines.find((line) => line.values.lot === lotId)?.values.sellingPrice ?? "",
            ])
          ),
        }
      : {}),
    salePricing: "billed-area",
    selectedIds: load.slabs.map((slab) => slab.slabCode),
    values: {
      booked: booking.bookedOn,
      booking: scope.bookingRef,
      lot: lotIds[0] ?? "",
      measurementUnit: booking.measurementUnit,
      notes: booking.notes,
      sold: load.dispatchedOn,
      ...(scope.adminView ? { price: billedAverage(lines) } : {}),
    },
  };
}

/**
 * The requested load of a pending dispatch: the same draft shape the dispatch form and the load tables
 * read, with the requested slabs. Rates appear only for a viewer who sees them.
 */
function pendingDispatchDraft(
  booking: ServerSaleBooking,
  scope: BookingScope,
  pending: SaleBookingPendingDispatch
): FactoryDraft {
  const lines = pending.slabs.map((slab): FactoryLine => {
    const line = bookingLine(slab, scope.lotOf);
    if (!scope.adminView) return line;
    return {
      ...line,
      values: { ...line.values, sellingPrice: slab.agreedRatePerSqft ?? "" },
    };
  });
  const lotIds = [...new Set(pending.slabs.map((slab) => scope.lotOf(slab.lotId)))];
  return {
    codeFormat: "plain",
    customerId: booking.customerId,
    id: scope.bookingRef,
    lines,
    lotIds,
    ...(scope.adminView && pending.lotPrices !== null
      ? { lotPrices: rateMap(pending.lotPrices, scope.lotOf) }
      : {}),
    salePricing: "billed-area",
    selectedIds: pending.slabs.map((slab) => slab.slabCode),
    values: {
      booked: booking.bookedOn,
      booking: scope.bookingRef,
      lot: lotIds[0] ?? "",
      measurementUnit: booking.measurementUnit,
      notes: booking.notes,
    },
  };
}

/** The client shape of a booking's pending change, or undefined when it has none. */
function pendingChangeRecord(booking: ServerSaleBooking, scope: BookingScope) {
  if (!booking.pendingChange) return;
  return {
    baseRevision: booking.pendingBaseRevision ?? booking.revision,
    draft: bookingDraft(
      booking,
      scope,
      booking.pendingSelection,
      booking.pendingLotIds,
      {
        booked: booking.pendingBookedOn ?? booking.bookedOn,
        measurementUnit: booking.pendingMeasurementUnit ?? booking.measurementUnit,
        notes: booking.pendingNotes ?? booking.notes,
      },
      booking.pendingCustomerId
    ),
    requestedAt: booking.pendingRequestedAt ?? "",
    requestedByRole: booking.pendingRequestedByRole ?? "employee",
  };
}

/** The client shape of a booking's dispatch request, or undefined when it has none. */
function pendingDispatchRecord(booking: ServerSaleBooking, scope: BookingScope) {
  const pending = booking.pendingDispatch;
  if (!pending) return;
  return {
    baseRevision: pending.baseRevision,
    draft: pendingDispatchDraft(booking, scope, pending),
    requestedAt: pending.requestedAt,
    requestedByMe: pending.requestedByMe,
  };
}

/** The booked date, unit and notes a sale froze at its first load. */
interface SaleSnapshot {
  booked: string;
  measurementUnit: ServerSaleBooking["measurementUnit"];
  notes: string;
}

/**
 * The sale's snapshot from `list_sale_bookings`. A booking with a sale always carries one, so a
 * missing value is a server fault, as a missing lot is.
 */
function saleSnapshot(booking: ServerSaleBooking): SaleSnapshot {
  const { saleBookedOn, saleMeasurementUnit, saleNotes } = booking;
  if (saleBookedOn === null || saleMeasurementUnit === null || saleNotes === null) {
    throw new Error(`${bookingReference(booking.bookingNumber)} has a sale without its snapshot.`);
  }
  return { booked: saleBookedOn, measurementUnit: saleMeasurementUnit, notes: saleNotes };
}

/**
 * The cumulative sale of a booking, `buildBookingSale`: every load's lines in
 * dispatch order, the lot list in first-line order, and billed-weighted rates per lot. The
 * booked date, unit and notes are the sale's frozen snapshot, not the booking's live values.
 */
function saleOperation(
  loads: FactoryDraft[],
  scope: BookingScope,
  snapshot: SaleSnapshot
): FactoryDraft {
  const [first] = loads;
  const lines = loads.flatMap((load) => load.lines);
  const lotIds = [...new Set(lines.map((line) => line.values.lot))];
  return {
    codeFormat: "plain",
    customerId: first.customerId,
    id: scope.saleRef,
    lines,
    lotIds,
    ...(scope.adminView
      ? {
          lotPrices: Object.fromEntries(
            lotIds.map((lotId) => [
              lotId,
              billedAverage(lines.filter((line) => line.values.lot === lotId)),
            ])
          ),
        }
      : {}),
    salePricing: "billed-area",
    selectedIds: loads.flatMap((load) => load.selectedIds),
    values: {
      ...first.values,
      booked: snapshot.booked,
      booking: scope.bookingRef,
      lot: lotIds[0] ?? "",
      measurementUnit: snapshot.measurementUnit,
      notes: snapshot.notes,
      ...(scope.adminView ? { price: billedAverage(lines) } : {}),
    },
  };
}

/** The `SAL-n` record: `makeFactoryRecord`'s sales branch, with the booking's customer name. */
function saleRecord(
  booking: ServerSaleBooking,
  operation: FactoryDraft,
  slabs: FactoryRecord[],
  scope: BookingScope
): FactoryRecord {
  const selected = new Set(operation.selectedIds);
  return {
    date: operation.values.sold.slice(0, 10),
    id: scope.saleRef,
    material: slabs.find((slab) => selected.has(slab.id))?.material ?? "Mixed granite",
    notes: operation.values.notes,
    operation,
    party: booking.customerName,
    quantity: String(operation.selectedIds.length),
    related: (operation.lotIds ?? []).join(", "),
    status: "Sold",
  };
}

/**
 * Server bookings become the client `SaleBooking` shape, newest first, and every completed
 * load becomes a `SAL-n` sale. `slabs` must already carry their `LOT-n` membership.
 */
function mapSaleBookings(bookings: ServerSaleBooking[], slabs: FactoryRecord[]) {
  const ordered = [...bookings].sort((left, right) => right.bookingNumber - left.bookingNumber);
  const sales: { record: FactoryRecord; saleNumber: number }[] = [];
  const records = ordered.map((booking): ClientSaleBooking => {
    const scope = bookingScope(booking);
    const dispatches = booking.dispatches.map((load) => ({
      date: load.dispatchedOn,
      draft: loadDraft(booking, load, scope),
      id: load.dispatchNumber,
      saleId: scope.saleRef,
    }));
    if (booking.saleNumber !== null && dispatches.length > 0) {
      const operation = saleOperation(
        dispatches.map((dispatch) => dispatch.draft),
        scope,
        saleSnapshot(booking)
      );
      sales.push({
        record: saleRecord(booking, operation, slabs, scope),
        saleNumber: booking.saleNumber,
      });
    }
    const pending = pendingChangeRecord(booking, scope);
    const pendingDispatch = pendingDispatchRecord(booking, scope);
    return {
      ...(booking.cancelledAt === null ? {} : { cancelledAt: booking.cancelledAt }),
      createdAt: booking.createdAt,
      ...(booking.dispatchedOn === null ? {} : { dispatchedAt: booking.dispatchedOn }),
      dispatches,
      draft: bookingDraft(
        booking,
        scope,
        booking.selection,
        booking.lotIds,
        {
          booked: booking.bookedOn,
          measurementUnit: booking.measurementUnit,
          notes: booking.notes,
        },
        booking.customerId
      ),
      history: booking.history.map((entry) => ({
        approvedAt: entry.approvedAt,
        approvedByRole: entry.approvedByRole,
        revision: entry.revision,
      })),
      id: scope.bookingRef,
      ...(pending ? { pendingChange: pending } : {}),
      ...(pendingDispatch ? { pendingDispatch } : {}),
      pricedLots: Object.fromEntries(
        booking.lots.map((lot) => [scope.lotOf(lot.lotId), lot.priced])
      ),
      revision: booking.revision,
      ...(booking.saleNumber === null ? {} : { saleId: scope.saleRef }),
      status: booking.status,
    };
  });
  // Sales are created at the first load and kept, so the newest sale is the highest number.
  const orderedSales = sales
    .sort((left, right) => right.saleNumber - left.saleNumber)
    .map((sale) => sale.record);
  return { bookings: records, sales: orderedSales };
}

/**
 * Server purchases, receipts, dressing entries, sawing jobs, slabs, processing entries, lots,
 * lot images, bookings and their sales become the record shape the table,
 * form, sheet and filters already consume. A block is `Received` once a receipt contains it, and
 * `In lot`, `Sold` or `Scrapped` once the shared derivation says so; dressing alone never advances
 * a block status. A slab that is a lot member carries its `LOT-n` code, the
 * lot party, and the server's derived cost split.
 */
export function mapFactoryRecords(
  purchases: Purchase[],
  receipts: Receipt[],
  dressing: DressingEntry[] = [],
  sawing: SawingJob[] = [],
  processing: ProcessingEntry[] = [],
  lots: Lot[] = [],
  lotImages: LotImages[] = [],
  bookings: ServerSaleBooking[] = [],
  scrap: ScrapEntry[] = []
): FactoryRecordMaps {
  const orderedPurchases = [...purchases].sort(
    (left, right) => right.purchaseNumber - left.purchaseNumber
  );
  const receivedCodes = new Set(
    receipts.flatMap((receipt) => receipt.lines.map((line) => line.blockCode))
  );

  const blocks: FactoryRecord[] = [];
  for (const purchase of orderedPurchases) {
    const purchaseId = purchaseReference(purchase.purchaseNumber);
    const purchaseBlocks = [...purchase.blocks].sort(
      (left, right) => left.position - right.position
    );
    for (const block of purchaseBlocks) {
      blocks.push({
        blockPosition: block.position,
        date: purchase.marked,
        id: block.code,
        material: purchase.colourName,
        notes: purchase.notes,
        operation: {
          id: block.code,
          labels: { colour: purchase.colourName, quarry: purchase.quarryName },
          lines: [],
          purchaseId,
          selectedIds: [],
          values: {
            billedQuantity: block.billedQuantity ?? "",
            colour: purchase.colourId,
            marked: purchase.marked,
            notes: purchase.notes,
            price: block.price ?? "",
            quarry: purchase.quarryId,
            unit: purchase.unit,
          },
        },
        party: purchase.quarryName,
        quantity:
          purchase.unit === "CBM" && block.billedQuantity !== null
            ? decimal(Number(block.billedQuantity), 3)
            : "—",
        related: purchase.unit,
        status: receivedCodes.has(block.code) ? "Received" : "Marked",
      });
    }
  }

  const orderedReceipts = [...receipts].sort(
    (left, right) => right.receiptNumber - left.receiptNumber
  );
  const receiving: FactoryRecord[] = orderedReceipts.map((receipt) => {
    const code = receiptCode(receipt.receiptNumber);
    const selectedIds = receipt.lines.map((line) => line.blockCode);
    // A receipt's material and source quarry come from the first selected
    // block in record order.
    const source = blocks.find((block) => selectedIds.includes(block.id));
    return {
      date: receipt.receivedAt.slice(0, 10),
      id: code,
      material: source?.material ?? "Mixed granite",
      notes: receipt.notes,
      operation: {
        id: code,
        labels: { carrier: receipt.carrierName, quarry: receipt.quarryName },
        lines: receipt.lines.map((line) => ({
          id: line.blockCode,
          values: { height: line.height, length: line.length, width: line.width },
        })),
        selectedIds,
        values: {
          carrier: receipt.carrierId,
          notes: receipt.notes,
          quarry: receipt.quarryId,
          received: receipt.receivedAt,
          ...(receipt.vehicleNo === undefined ? {} : { vehicleNo: receipt.vehicleNo ?? "" }),
          ...(receipt.transportCharge === null
            ? {}
            : { appliedTransportRate: receipt.transportCharge }),
        },
      },
      party: receipt.carrierName,
      quantity: String(selectedIds.length),
      related: source?.party ?? "",
    };
  });

  const pieces: FactoryRecord[] = dressing.map((entry) => {
    const code = dressingReference(entry.dressingNumber);
    const inputCode = entry.inputPieceCode ?? entry.blockCode;
    const machines = [...new Set(entry.cuts.map((cut) => cut.machineName))].join(", ");
    const operation: FactoryDraft = {
      cuts: entry.cuts.map((cut) => ({
        id: cut.cutKey,
        labels: { machine: cut.machineName },
        values: {
          machine: cut.machineId,
          ...(cut.appliedCostPerCut === null ? {} : { appliedCutRate: cut.appliedCostPerCut }),
        },
      })),
      id: code,
      ...(entry.inputDressingNumber === null
        ? {}
        : { inputDressingId: dressingReference(entry.inputDressingNumber) }),
      lines: entry.lines.map((line) => ({
        id: line.pieceCode,
        values: { height: line.height, length: line.length, width: line.width },
      })),
      pieceSequence: entry.pieceSequence,
      selectedIds: [],
      values: { block: inputCode, dressed: entry.dressedAt, notes: entry.notes },
    };
    return {
      date: entry.dressedAt.slice(0, 10),
      id: code,
      material: entry.colourName,
      notes: entry.notes,
      operation,
      party: inputCode,
      quantity: String(entry.lines.length),
      related: machines,
    };
  });

  const orderedSawing = [...sawing].sort((left, right) => right.sawingNumber - left.sawingNumber);
  const slabs: FactoryRecord[] = [];
  const sawingRecords: FactoryRecord[] = orderedSawing.map((job) => {
    const code = sawingReference(job);
    const [firstRange] = job.ranges;
    const lastRange = job.ranges.at(-1);
    // `withSawingRangeValues` keeps the flat job values in step with the last range.
    const count = lastRange ? String(Number(lastRange.to)) : String(job.slabs.length);
    const operation: FactoryDraft = {
      codeFormat: "plain",
      id: code,
      inputDressingId: dressingReference(job.dressingNumber),
      labels: { machine: job.machineName },
      lines: [],
      sawingRanges: job.ranges.map((range) => ({
        from: range.from,
        length: range.length,
        to: range.to,
        width: range.width,
      })),
      selectedIds: [],
      values: jobValues(job, firstRange, count),
    };
    // Slabs keep the newest job first; inside a job they follow their ascending serial.
    for (const slab of [...job.slabs].sort((left, right) => left.serial - right.serial)) {
      const measurements = slabMeasurements(slab);
      slabs.push({
        date: job.sawedOut.slice(0, 10),
        id: slab.code,
        material: job.colourName,
        notes: slab.notes,
        operation: {
          id: slab.code,
          // The slab row carries its quarry's name only; it is display text, never a write input.
          labels: { quarry: job.quarryName },
          lines: [],
          selectedIds: [],
          values: {
            // A non-admin receives no cost at all; the server starts from the base.
            ...(slab.baseCost === null || slab.cost === null
              ? {}
              : { baseCost: slab.baseCost, cost: slab.cost }),
            ...(slab.scrapCost === null ? {} : { scrapCost: slab.scrapCost }),
            cutAxis: job.cutAxis,
            dimensionUnit: "in",
            length: slab.length,
            notes: slab.notes,
            piece: job.pieceCode,
            quarry: slab.quarryId ?? job.quarryName,
            stage: slab.stage,
            thickness: slab.thickness,
            width: slab.height,
          },
          ...(measurements ? { measurements } : {}),
        },
        party: "Sawing output",
        quantity: "1",
        related: code,
        status: slab.status as RecordStatus,
      });
    }
    return {
      date: job.sawedIn.slice(0, 10),
      id: code,
      material: job.colourName,
      notes: job.notes,
      operation,
      party: job.machineName,
      quantity: count,
      related: job.pieceCode,
      status: "Complete",
    };
  });

  // Processing entries are newest first, as `list_processing` returns them.
  const orderedProcessing = [...processing].sort(
    (left, right) => right.processingNumber - left.processingNumber
  );
  const processingRecords: FactoryRecord[] = orderedProcessing.map((entry) => {
    const code = processingReference(entry);
    const operation: FactoryDraft = {
      codeFormat: "plain",
      id: code,
      labels: { machine: entry.processingLineName },
      lines: entry.lines.map((line) => ({
        id: line.lineKey,
        labels: { item: line.item },
        values: {
          item: line.consumableId,
          processedArea: line.processedArea,
          // A non-admin never receives the frozen rate; the shared cost surfaces are hidden.
          ...(line.appliedRate === null ? {} : { appliedRate: line.appliedRate }),
          appliedUnit: line.unit,
        },
      })),
      scrapAfterProcessing: entry.scrapAfterProcessing,
      scrappedIds: entry.scrappedCodes,
      scrapReason: entry.scrapReason,
      selectedIds: entry.slabCodes,
      values: {
        machine: entry.processingLineId,
        notes: entry.notes,
        stage: entry.stage,
        started: entry.startedAt,
      },
    };
    // A processing entry's material comes from its first selected slab in
    // global slab order and falls back to `Mixed granite`.
    const firstSelected = slabs.find((slab) => entry.slabCodes.includes(slab.id));
    return {
      date: entry.startedAt.slice(0, 10),
      id: code,
      material: firstSelected?.material ?? "Mixed granite",
      notes: entry.notes,
      operation,
      party: entry.stage,
      quantity: String(entry.slabCodes.length),
      related: entry.slabCodes.join(", "),
    };
  });

  // Lots are newest first, exactly as `list_lots` returns them, and their members are stamped
  // with the lot code and the lot's party.
  const orderedLots = [...lots].sort((left, right) => right.lotNumber - left.lotNumber);
  const imagesByLot = new Map(lotImages.map((entry) => [entry.lotCode, entry.images]));
  const memberLots = new Map<string, { lotId: string; party: string }>();
  const lotRecords: FactoryRecord[] = orderedLots.map((lot) => {
    const code = lot.lotCode;
    // The lot form has no yard field, so the lot party is blank.
    const lotParty = "";
    for (const slabCode of lot.slabCodes) {
      memberLots.set(slabCode, { lotId: code, party: lotParty });
    }
    // Members follow global slab order.
    const members = slabs.filter((slab) => lot.slabCodes.includes(slab.id));
    const operation: FactoryDraft = {
      codeFormat: "plain",
      contractorProduction: lot.admissions.map((admission) => ({
        areaSqft: admission.areaSqft,
        slabId: admission.slabCode,
        stockedOn: admission.stockedOn,
      })),
      id: code,
      lines: [],
      // Image bodies arrive per lot from `/api/lot-images/[lotCode]`; the list read carries only a count.
      lotImages: imagesByLot.get(code) ?? [],
      selectedIds: [...lot.slabCodes],
      values: {
        ...(lot.emptiedByTransfer ? { emptiedByTransfer: "true" } : {}),
        ...(lot.emptyMaterial === null ? {} : { emptyMaterial: lot.emptyMaterial }),
        ...(lot.emptyQuarry === null ? {} : { emptyQuarry: lot.emptyQuarry }),
        lotName: lot.name,
        notes: lot.notes,
        ...(lot.quotedPrice === null ? {} : { quotedPrice: lot.quotedPrice }),
        stocked: lot.stockedAt,
      },
    };
    return {
      date: lot.stockedAt.slice(0, 10),
      id: code,
      material: lotMaterial(members, lot.emptyMaterial),
      notes: lot.notes,
      operation,
      party: lotParty,
      quantity: String(lot.slabCodes.length),
      related: lot.slabCodes.join(", "),
      status: lot.status as RecordStatus,
    };
  });

  // A lot member reads its `LOT-n` code and the lot's party, exactly as an allocation writes
  // them; its status (`In lot`) and cost split already came from the server.
  const lotSlabs: FactoryRecord[] = slabs.map((slab) => {
    const member = memberLots.get(slab.id);
    if (!(member && slab.operation)) return slab;
    return {
      ...slab,
      operation: {
        ...slab.operation,
        values: { ...slab.operation.values, lot: member.lotId },
      },
      party: member.party,
    };
  });

  // Bookings read the lot membership just written above, so they map after the slabs.
  const bookingRecords = mapSaleBookings(bookings, lotSlabs);

  // The ledger comes from `list_scrap`, so an entry recorded without a processing entry
  // (independent scrap) is present too, with the cost recipients it froze: the server divides a
  // donor's cost over them, and both an attached and a detached entry read them from the same
  // frozen `recipient_slab_ids`.
  // The ledger is stored in `SCR-n` order, and each entry is appended as it is recorded.
  const scrapEntries: SlabScrapEntry[] = [...scrap]
    .sort((left, right) => left.number - right.number)
    .map((entry) => ({
      createdAt: entry.createdAt,
      createdByRole: entry.createdByRole,
      id: scrapReference(entry.number),
      items: entry.items.map((item) => ({
        area: Number(item.area),
        colour: item.colour,
        ...(item.lotCode === null ? {} : { lotId: item.lotCode }),
        processingIds: processingRecords
          .filter(
            (candidate) =>
              candidate.operation && processedSlabIds(candidate.operation).includes(item.slabCode)
          )
          .map((candidate) => candidate.id),
        quarry: item.quarry,
        recipientIds: item.recipientCodes,
        slabId: item.slabCode,
        stage: item.stage,
      })),
      processingId: entry.processingCode ?? undefined,
      reason: entry.reason,
    }));

  // Every save ends in `syncPurchasedBlockStatuses`, so a block that is fully sawn and
  // whose slabs have all moved on reads `In lot`, `Sold` or `Scrapped` there instead of staying
  // `Received`. Reusing that function keeps the advanced states reachable from `/api` records
  // without a second rule.
  const derivedBlocks = syncPurchasedBlockStatuses({
    ...emptyRecords(),
    blocks,
    pieces,
    receiving,
    sawing: sawingRecords,
    slabs: lotSlabs,
  }).blocks;

  return {
    allRecords: {
      ...emptyRecords(),
      blocks: derivedBlocks,
      bookings: bookingRecords.bookings,
      lots: lotRecords,
      pieces,
      processing: processingRecords,
      receiving,
      sales: bookingRecords.sales,
      sawing: sawingRecords,
      scrap: scrapEntries,
      slabs: lotSlabs,
    },
    blocks: derivedBlocks,
    lots: lotRecords,
    pieces,
    processing: processingRecords,
    receipts: receiving,
    sawing: sawingRecords,
    slabs: lotSlabs,
  };
}
