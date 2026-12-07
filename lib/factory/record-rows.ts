import { PROCESSING_STAGES, type ProcessingStage } from "@/constants/consumables";
import type { FactoryRecord } from "@/lib/factory/data";
import { formatFactoryCode, formatFactoryCodeList } from "@/lib/factory/factory-codes";
import { numberValue } from "@/lib/factory/factory-operations";
import { isBookingSection, type RecordSection } from "@/lib/factory/record-sections";
import { type AccessRole, canEditSection } from "@/lib/shell/access";
import type {
  RecordRowCapabilities,
  RecordRowDispatchState,
  RecordRowMobileSummary,
} from "@/types/record-rows";
import { formatAmount } from "@/utils/format-money";
import { pluralize } from "@/utils/pluralize";

/** One row's flags: what it carries, with the section's edit rule filling what it does not. */
export interface RecordRowInput {
  record: FactoryRecord;
  role: AccessRole;
  section: RecordSection;
}

/** One row's dispatch state: what the row carries, if anything. */
export interface RecordRowDispatchInput {
  record: FactoryRecord;
}

/** What the phone list paints for one row. */
export interface RecordRowSummaryInput {
  record: FactoryRecord;
  role: AccessRole;
  section: RecordSection;
}

/** `getProcessingStageNumber`, without importing a component module into the data layer. */
function processingStageNumber(stage: string): number {
  return PROCESSING_STAGES.indexOf(stage as ProcessingStage) + 1;
}

function textSummary(
  section: RecordSection,
  record: FactoryRecord,
  role: AccessRole
): RecordRowMobileSummary | undefined {
  const { operation } = record;
  if (!operation) return undefined;
  const meta =
    section === "blocks" && role === "admin"
      ? `${formatAmount(numberValue(operation.values, "price"))}${operation.values.unit === "CBM" ? " / m³" : " lump sum"}`
      : undefined;
  return {
    kind: "text",
    ...(meta === undefined ? {} : { meta }),
    text: operationContext(section, record) ?? "",
  };
}

/** The context line the phone list paints under a row that has no lot or booking summary. */
function operationContext(section: RecordSection, record: FactoryRecord) {
  const { operation } = record;
  if (!operation) return;
  if (section === "blocks") return "Not measured";
  if (section === "sawing") {
    return formatFactoryCode(operation.values.piece ?? "");
  }
  if (section === "processing") {
    const { stage } = operation.values;
    return stage
      ? `Stage ${processingStageNumber(stage)} of ${PROCESSING_STAGES.length} · ${stage}`
      : undefined;
  }
  if (section === "lots") {
    return pluralize(record.quantity, "slab");
  }
  if (section === "receiving") {
    return formatFactoryCodeList(operation.selectedIds.join(", ") ?? "");
  }
  return formatFactoryCodeList(record.related);
}

/**
 * The flags a row acts on: the ones its read computed, with the section's edit rule filling a flag
 * the row does not carry (a dressing or sawing row's Edit action).
 */
export function resolveRecordRowFlags({
  record,
  role,
  section,
}: RecordRowInput): Required<RecordRowCapabilities> {
  const factorySection = isBookingSection(section) ? null : section;
  return {
    canDelete: false,
    canEdit: factorySection !== null && canEditSection(role, factorySection),
    canMoveSlabs: canEditSection(role, "lots"),
    canStartMeasurement: record.status === "Available",
    pendingDispatch: false,
    reserved: false,
    ...record.rowData?.capabilities,
  };
}

/** The dispatch action's state, as the booking row's read computed it. */
export function recordRowDispatch(input: RecordRowDispatchInput): RecordRowDispatchState | null {
  return input.record.rowData?.dispatch ?? null;
}

/**
 * One row's details-sheet preview, built by its table's mapper and typed by the sheet's own view.
 * It is absent when the sheet opens without its table row (a reference-only open).
 */
export function recordDetailPreview<TView>(record: FactoryRecord): TView | undefined {
  return record.rowData?.detailPreview as TView | undefined;
}

/** The phone list's summary: the one the row's read computed, or the text its operation carries. */
export function recordRowSummary(input: RecordRowSummaryInput): RecordRowMobileSummary | undefined {
  return input.record.rowData?.summary ?? textSummary(input.section, input.record, input.role);
}
