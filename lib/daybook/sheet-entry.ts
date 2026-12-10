import type { DaybookEntry, DaybookEntryDetail, DaybookHistoryRow } from "@/types/daybook";

/**
 * What the entry sheet shows an entry with: the list row it opened from, or the same fields from the
 * detail read. A feed row is pending and carries no Done time; a History row is done and carries it.
 */
export type DaybookSheetEntry = DaybookEntry & {
  /** When the entry was marked done; `null` while it is pending. */
  doneAt: string | null;
  status: "done" | "pending";
};

/** The sheet's entry from the list row it opened from. Everything the sheet shows comes from the row. */
export function sheetEntryFromRow(row: DaybookEntry | DaybookHistoryRow): DaybookSheetEntry {
  if ("doneAt" in row) return { ...row, status: "done" };
  return { ...row, doneAt: null, status: "pending" };
}

/**
 * The sheet's entry from the detail read, for a deep link with no row and for the fields the row cannot
 * supply. `viewed` is an administrator's flag: a member who is not an administrator has none.
 */
export function sheetEntryFromDetail(
  detail: DaybookEntryDetail,
  isAdmin: boolean
): DaybookSheetEntry {
  return {
    accountingNote: detail.accountingNote,
    authorAvatarUrl: detail.authorAvatarUrl,
    authorName: detail.authorName,
    changedSinceView: detail.changedSinceView,
    code: detail.code,
    contentRevision: detail.contentRevision,
    createdAt: detail.createdAt,
    description: detail.description,
    doneAt: detail.doneAt,
    editedAt: detail.editedAt,
    entryDate: detail.entryDate,
    entryNumber: detail.entryNumber,
    id: detail.id,
    isOwn: detail.isOwn,
    particulars: detail.particulars,
    photos: detail.photos,
    status: detail.status,
    typeKey: detail.typeKey,
    typeLabel: detail.typeLabel,
    version: detail.version,
    viewed: isAdmin ? detail.lastView !== null : null,
  };
}
