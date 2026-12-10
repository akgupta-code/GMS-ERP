/** One of the entry types an employee can choose from. */
export interface DaybookType {
  key: string;
  label: string;
}

/** A stored photo with the signed link for the current response. */
export interface DaybookPhoto {
  storagePath: string;
  url: string;
}

/**
 * A pending entry as the feed shows it, and a done entry as History shows it (`DaybookHistoryRow`).
 * The admin-only fields are `null` for an employee.
 */
export interface DaybookEntry {
  accountingNote: string | null;
  /** A signed link for the author's profile picture; `null` when there is none, so the row shows initials. */
  authorAvatarUrl: string | null;
  authorName: string;
  changedSinceView: boolean | null;
  code: string;
  contentRevision: number;
  createdAt: string;
  description: string;
  editedAt: string | null;
  entryDate: string;
  entryNumber: number;
  id: string;
  isOwn: boolean;
  particulars: string;
  photos: DaybookPhoto[];
  typeKey: string;
  typeLabel: string;
  version: number;
  /** Admin only: the caller has opened this entry. */
  viewed: boolean | null;
}

export interface DaybookHistoryRow extends DaybookEntry {
  doneAt: string;
}

/** The keyset position after the last row of a page. */
export interface DaybookFeedCursor {
  before: string;
  beforeId: string;
}

export interface DaybookFeedPage {
  nextCursor: DaybookFeedCursor | null;
  rows: DaybookEntry[];
}

export interface DaybookHistoryPage {
  rows: DaybookHistoryRow[];
  total: number;
}

export interface DaybookHistoryParams {
  authorId: string | null;
  from: string | null;
  page: number;
  pageSize: number;
  search: string;
  to: string | null;
  typeKey: string | null;
}

/** The administrator's attention filters on the feed; one at a time. */
export type DaybookAttention = "changed" | "unviewed" | "photos" | "note";

/** The feed's filters as the page holds them; `search` is the text committed by submit or clear. */
export interface DaybookFeedFilters {
  attention: DaybookAttention | null;
  authorId: string | null;
  /** Jump to day: entries whose factory day is on or before this `YYYY-MM-DD`. */
  onOrBefore: string | null;
  search: string;
  typeKey: string | null;
}

export interface DaybookFilterOption {
  key: string;
  label: string;
}

/** The choices the feed and History filter by. Authors are the email local parts. */
export interface DaybookFilterOptions {
  doneAuthors: DaybookFilterOption[];
  pendingAuthors: DaybookFilterOption[];
  types: DaybookFilterOption[];
}

/** The pending entries each administrator attention filter would show. */
export interface DaybookAttentionCounts {
  changed: number;
  note: number;
  photos: number;
  unviewed: number;
}

/** The content of one version of an entry, as the detail read returns it. */
export interface DaybookRevision {
  description: string;
  editedAt: string | null;
  particulars: string;
  photos: DaybookPhoto[];
  revision: number;
  typeKey: string;
  typeLabel: string;
}

/** The entry a reference number names: its id, and the `DBK-n` code its address carries. */
export interface DaybookEntryLookup {
  code: string;
  id: string;
}

export interface DaybookEntryDetail {
  accountingNote: string | null;
  authorAvatarUrl: string | null;
  authorName: string;
  changedSinceView: boolean | null;
  code: string;
  contentRevision: number;
  createdAt: string;
  description: string;
  doneAt: string | null;
  editedAt: string | null;
  entryDate: string;
  entryNumber: number;
  id: string;
  isOwn: boolean;
  /** Administrator only; `null` for an employee or when this administrator has not viewed the entry. */
  lastView: { snapshot: DaybookRevision | null; viewedRevision: number } | null;
  particulars: string;
  photos: DaybookPhoto[];
  previousRevision: DaybookRevision | null;
  status: "done" | "pending";
  typeKey: string;
  typeLabel: string;
  version: number;
}

export interface DaybookCreated {
  authorName: string;
  code: string;
  createdAt: string;
  entryDate: string;
  entryNumber: number;
  id: string;
  typeKey: string;
  typeLabel: string;
  version: number;
}

export interface DaybookUpdated {
  contentChanged: boolean;
  contentRevision: number;
  version: number;
}

/** The version a note, done, reopen or view write answers with. */
export interface DaybookVersioned {
  version: number;
}

/** What Clear history answers with: the number of done entries it deleted. */
export interface DaybookHistoryCleared {
  cleared: number;
}

export interface DaybookViewed {
  contentRevision: number;
}

export interface DaybookPhotoUpload {
  storagePath: string;
  url: string;
}
