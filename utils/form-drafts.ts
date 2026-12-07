import type { FactorySectionId } from "@/lib/factory/data";
import {
  canEditFactoryRecord,
  type FactoryDraft,
  type FactoryRecords,
  getFactoryFields,
  newFactoryDraft,
} from "@/lib/factory/factory-operations";
import { newPurchaseBatchDraft } from "@/lib/factory/purchase-batches";
import { draftForStorage } from "@/lib/lot-images/draft";
import type { MasterData } from "@/lib/masters/master-data";
import { isActiveBooking } from "@/lib/sales/booking-stock";
import { bookingSlabs, newBookingDraft } from "@/lib/sales/sale-bookings";
import { canEditSection } from "@/lib/shell/access";
import type { WorkspaceSection } from "@/lib/shell/workspace";
import { factoryDraftSchema } from "@/lib/validations/factory-draft";
import type { FormDraftEntry } from "@/lib/validations/form-drafts";
import type { SaleBooking } from "@/types/sale-booking";
import { pluralize } from "@/utils/pluralize";

export function findLatestFormDraft(
  entries: FormDraftEntry[],
  context: Pick<FormDraftEntry, "role"> & { section: WorkspaceSection }
): FormDraftEntry | undefined {
  return entries
    .filter((entry) => entry.role === context.role && entry.section === context.section)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0];
}

/**
 * The saved draft a route resumes: the role's latest draft in the section, only when it is the draft
 * the route names. An older draft is never resumed; the draft provider reports it instead.
 */
export function resumedFormDraft(
  entries: FormDraftEntry[],
  context: Pick<FormDraftEntry, "role"> & { recoveryId?: string; section: WorkspaceSection }
): FormDraftEntry | undefined {
  const latest = findLatestFormDraft(entries, { role: context.role, section: context.section });
  return latest !== undefined && latest.id === context.recoveryId ? latest : undefined;
}

export function formDraftSourceSnapshot(draft: FactoryDraft): string {
  return JSON.stringify(factoryDraftSchema.parse(draftForStorage(draft)));
}

// A snapshot saved before links were stripped still carries them, so both sides are read in the
// stored form. A link is signed per read, so comparing raw text would call an unchanged record edited.
function sourceSnapshotMatches(stored: string | undefined, draft: FactoryDraft): boolean {
  if (stored === undefined) return false;
  try {
    return formDraftSourceSnapshot(JSON.parse(stored)) === formDraftSourceSnapshot(draft);
  } catch {
    return false;
  }
}

export function formDraftAvailabilityWarning(
  entry: FormDraftEntry,
  records: FactoryRecords,
  reserved?: ReadonlySet<string>
): string | null {
  if (entry.section !== "bookings") return null;
  const availableIds = new Set(bookingSlabs(entry.draft, records, reserved).map((slab) => slab.id));
  const unavailableCount = entry.draft.selectedIds.filter((id) => !availableIds.has(id)).length;
  if (!unavailableCount) return null;
  return `${pluralize(unavailableCount, "selected slab")} ${unavailableCount === 1 ? "is" : "are"} no longer available. Your measurements have been kept. Review the slab and lot selections before saving.`;
}

function bookingDraftResumeError(
  entry: FormDraftEntry,
  records: FactoryRecords,
  booking?: SaleBooking
): string | null {
  if (!entry.sourceId)
    return entry.section === "dispatches" ? "The original booking is missing." : null;
  // A bounded booking context carries the booking itself instead of the whole booking list.
  const source =
    booking?.id === entry.sourceId
      ? booking
      : records.bookings.find((item) => item.id === entry.sourceId);
  if (!(source && isActiveBooking(source)))
    return "The original booking is no longer active. Your draft has been kept.";
  if (source.pendingChange)
    return "This booking is awaiting approval. Resume this draft after the change is reviewed.";
  if (source.pendingDispatch)
    return "This booking is awaiting a dispatch decision. Resume this draft after the request is resolved.";
  if (source.revision !== entry.baseRevision)
    return "This booking changed after the draft was started. Your draft has been kept to avoid overwriting newer work.";
  return null;
}

export function formDraftResumeError(
  entry: FormDraftEntry,
  records: FactoryRecords,
  booking?: SaleBooking
): string | null {
  if (entry.section === "bookings" || entry.section === "dispatches") {
    return bookingDraftResumeError(entry, records, booking);
  }
  if (!canEditSection(entry.role, entry.section))
    return "You cannot edit records in this workspace.";
  if (!entry.sourceId) return null;
  const record = records[entry.section].find((item) => item.id === entry.sourceId);
  if (!(record?.operation && canEditFactoryRecord(entry.section, record, records)))
    return "The original record is no longer editable. Your draft has been kept.";
  if (!sourceSnapshotMatches(entry.sourceSnapshot, record.operation))
    return "This record changed after the draft was started. Your draft has been kept to avoid overwriting newer work.";
  return null;
}

/** The fields a new draft fills from master data, in the order the form shows them. */
function masterFieldKeys(section: FactorySectionId, master: MasterData): string[] {
  return getFactoryFields(section, master)
    .filter((field) => field.master)
    .map((field) => field.key);
}

// A recovered draft keeps every value it already holds; only a field the passed master would
// default for a new draft is filled, and a new record now defaults no source, carrier or machine.
function withMasterDefaults(
  draft: FactoryDraft,
  fresh: FactoryDraft,
  section: FactorySectionId,
  master: MasterData
): FactoryDraft {
  const values = { ...draft.values };
  let { labels } = draft;
  for (const key of masterFieldKeys(section, master)) {
    if (!(values[key] ?? "").trim() && fresh.values[key]) {
      values[key] = fresh.values[key];
      const label = fresh.labels?.[key];
      if (label) labels = { ...labels, [key]: label };
    }
  }
  return { ...draft, labels, values };
}

export function rebaseFormDraft(
  entry: FormDraftEntry,
  records: FactoryRecords,
  master: MasterData,
  nextReference?: string
): FormDraftEntry {
  if (entry.sourceId) return entry;
  if (entry.section === "bookings") {
    return {
      ...entry,
      draft: { ...entry.draft, id: nextReference ?? newBookingDraft(records).id },
    };
  }
  if (entry.section === "dispatches") return entry;
  if (entry.section === "blocks") {
    const next = newPurchaseBatchDraft(records, master);
    const draft = withMasterDefaults(entry.draft, next, "blocks", master);
    return { ...entry, draft: { ...draft, id: next.id, purchaseId: next.purchaseId } };
  }
  const section: FactorySectionId = entry.section;
  const fresh = newFactoryDraft(section, records, master);
  const draft = withMasterDefaults(entry.draft, fresh, section, master);
  const id = records[section].some((record) => record.id === entry.draft.id)
    ? fresh.id
    : entry.draft.id;
  return { ...entry, draft: { ...draft, id } };
}
