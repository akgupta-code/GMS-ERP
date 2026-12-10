import "server-only";
import type {
  DaybookAttentionCounts,
  DaybookCreated,
  DaybookEntry,
  DaybookEntryDetail,
  DaybookFilterOptions,
  DaybookHistoryRow,
  DaybookPhoto,
  DaybookRevision,
  DaybookType,
  DaybookUpdated,
} from "@/types/daybook";

/** The signed links for one response, keyed by storage path. */
export type DaybookSignedUrls = ReadonlyMap<string, string>;

/** One row of `query_daybook_feed` and `query_daybook_history`. */
export interface DaybookListRow {
  accounting_note: string | null;
  author_name: string;
  changed_since_view: boolean | null;
  content_revision: number;
  created_at: string;
  description: string;
  done_at?: string;
  edited_at: string | null;
  entry_code: string;
  entry_date: string;
  entry_id: string;
  entry_number: number;
  is_own: boolean;
  particulars: string;
  photo_paths: string[] | null;
  total_count?: number | string;
  type_key: string;
  type_label: string;
  version: number;
  /** Admin only, null otherwise. The history read has no such column, so it is absent there. */
  viewed?: boolean | null;
}

/** One row of `daybook_filter_options`: a type, a pending author or a done author. */
export interface DaybookFilterOptionRow {
  key: string;
  kind: string;
  label: string;
}

/** The row of `daybook_attention_counts`. */
export interface DaybookAttentionRow {
  changed: number | string;
  note: number | string;
  photos: number | string;
  unviewed: number | string;
}

/** One revision as `get_daybook_entry` and `daybook_content_json` return it. */
export interface DaybookRevisionJson {
  description: string;
  edited_at: string | null;
  edited_by_name: string | null;
  particulars: string;
  photo_paths: string[] | null;
  revision: number;
  type_key: string;
  type_label: string;
}

/** The `jsonb` that `get_daybook_entry` returns. */
export interface DaybookDetailJson {
  accounting_note?: string | null;
  author_name: string;
  changed_since_view?: boolean | null;
  code: string;
  content_revision: number;
  created_at: string;
  description: string;
  done_at?: string | null;
  edited_at: string | null;
  edited_by_name: string | null;
  entry_date: string;
  entry_number: number;
  id: string;
  is_own: boolean;
  particulars: string;
  photo_paths: string[] | null;
  previous_revision: DaybookRevisionJson | null;
  status: "done" | "pending";
  type_key: string;
  type_label: string;
  version: number;
  viewed: { snapshot: DaybookRevisionJson | null; viewed_revision: number } | null;
}

/** One row of `create_daybook_entry`. `is_new` is false for an identical replay. */
export interface DaybookCreatedRow {
  author_name: string;
  created_at: string;
  entry_code: string;
  entry_date: string;
  entry_id: string;
  entry_number: number;
  is_new: boolean;
  type_key: string;
  type_label: string;
  version: number;
}

export interface DaybookUpdatedRow {
  content_changed: boolean;
  content_revision: number;
  entry_id: string;
  version: number;
}

function photosFor(
  paths: readonly string[] | null | undefined,
  urls: DaybookSignedUrls
): DaybookPhoto[] | null {
  const photos: DaybookPhoto[] = [];
  for (const storagePath of paths ?? []) {
    const url = urls.get(storagePath);
    if (url === undefined) return null;
    photos.push({ storagePath, url });
  }
  return photos;
}

/** The signed profile-picture links for one response, keyed by entry id. Missing ids show initials. */
export type DaybookAuthorAvatars = ReadonlyMap<string, string>;

/** The paths a list read's rows name, so one signing call covers the whole response. */
export function daybookListPaths(rows: readonly DaybookListRow[]): string[] {
  return rows.flatMap((row) => row.photo_paths ?? []);
}

/** The paths one detail names: the current content, the previous version and the viewed snapshot. */
export function daybookDetailPaths(detail: DaybookDetailJson): string[] {
  return [
    ...(detail.photo_paths ?? []),
    ...(detail.previous_revision?.photo_paths ?? []),
    ...(detail.viewed?.snapshot?.photo_paths ?? []),
  ];
}

function baseEntry(
  row: DaybookListRow,
  urls: DaybookSignedUrls,
  avatars: DaybookAuthorAvatars
): DaybookEntry | null {
  const photos = photosFor(row.photo_paths, urls);
  if (photos === null) return null;
  return {
    accountingNote: row.accounting_note,
    authorAvatarUrl: avatars.get(row.entry_id) ?? null,
    authorName: row.author_name,
    changedSinceView: row.changed_since_view,
    code: row.entry_code,
    contentRevision: row.content_revision,
    createdAt: row.created_at,
    description: row.description,
    editedAt: row.edited_at,
    entryDate: row.entry_date,
    entryNumber: row.entry_number,
    id: row.entry_id,
    isOwn: row.is_own,
    particulars: row.particulars,
    photos,
    typeKey: row.type_key,
    typeLabel: row.type_label,
    version: row.version,
    viewed: row.viewed ?? null,
  };
}

/** A pending feed row. `null` when a row is unusable or a photo has no link. */
export function toDaybookEntry(
  row: DaybookListRow,
  urls: DaybookSignedUrls,
  avatars: DaybookAuthorAvatars
): DaybookEntry | null {
  return baseEntry(row, urls, avatars);
}

/** A done row as History shows it. */
export function toDaybookHistoryRow(
  row: DaybookListRow,
  urls: DaybookSignedUrls,
  avatars: DaybookAuthorAvatars
): DaybookHistoryRow | null {
  const entry = baseEntry(row, urls, avatars);
  if (entry === null || typeof row.done_at !== "string") return null;
  return { ...entry, doneAt: row.done_at };
}

/** A `total_count` read off a page's first row; an empty page past the end reports no total. */
export function daybookTotal(rows: readonly DaybookListRow[]): number {
  const total = rows[0]?.total_count;
  if (total === undefined) return 0;
  return typeof total === "number" ? total : Number(total);
}

export function toDaybookType(row: { type_key: string; type_label: string }): DaybookType {
  return { key: row.type_key, label: row.type_label };
}

/**
 * The filter choices, grouped by kind. Returns `null` for an unknown kind, which the route answers
 * as a server error rather than a partial list.
 */
export function toDaybookFilterOptions(
  rows: readonly DaybookFilterOptionRow[]
): DaybookFilterOptions | null {
  const options: DaybookFilterOptions = { doneAuthors: [], pendingAuthors: [], types: [] };
  for (const row of rows) {
    const option = { key: row.key, label: row.label };
    if (row.kind === "type") options.types.push(option);
    else if (row.kind === "pending_author") options.pendingAuthors.push(option);
    else if (row.kind === "done_author") options.doneAuthors.push(option);
    else return null;
  }
  return options;
}

/** The four attention counts. Returns `null` when a count is missing or not a number. */
export function toDaybookAttentionCounts(row: DaybookAttentionRow): DaybookAttentionCounts | null {
  const changed = Number(row.changed);
  const note = Number(row.note);
  const unviewed = Number(row.unviewed);
  const photos = Number(row.photos);
  if (![changed, note, unviewed, photos].every(Number.isFinite)) return null;
  return { changed, note, photos, unviewed };
}

function toRevision(json: DaybookRevisionJson, urls: DaybookSignedUrls): DaybookRevision | null {
  const photos = photosFor(json.photo_paths, urls);
  if (photos === null) return null;
  return {
    description: json.description,
    editedAt: json.edited_at,
    particulars: json.particulars,
    photos,
    revision: json.revision,
    typeKey: json.type_key,
    typeLabel: json.type_label,
  };
}

/** The entry detail. `null` when a photo has no link or a revision is unusable. */
export function toDaybookEntryDetail(
  json: DaybookDetailJson,
  urls: DaybookSignedUrls,
  avatars: DaybookAuthorAvatars
): DaybookEntryDetail | null {
  const photos = photosFor(json.photo_paths, urls);
  if (photos === null) return null;

  let previousRevision: DaybookRevision | null = null;
  if (json.previous_revision) {
    previousRevision = toRevision(json.previous_revision, urls);
    if (previousRevision === null) return null;
  }

  let lastView: DaybookEntryDetail["lastView"] = null;
  if (json.viewed) {
    const snapshot = json.viewed.snapshot ? toRevision(json.viewed.snapshot, urls) : null;
    if (json.viewed.snapshot && snapshot === null) return null;
    lastView = { snapshot, viewedRevision: json.viewed.viewed_revision };
  }

  return {
    accountingNote: json.accounting_note ?? null,
    authorAvatarUrl: avatars.get(json.id) ?? null,
    authorName: json.author_name,
    changedSinceView: json.changed_since_view ?? null,
    code: json.code,
    contentRevision: json.content_revision,
    createdAt: json.created_at,
    description: json.description,
    doneAt: json.done_at ?? null,
    editedAt: json.edited_at,
    entryDate: json.entry_date,
    entryNumber: json.entry_number,
    id: json.id,
    isOwn: json.is_own,
    lastView,
    particulars: json.particulars,
    photos,
    previousRevision,
    status: json.status,
    typeKey: json.type_key,
    typeLabel: json.type_label,
    version: json.version,
  };
}

export function toDaybookCreated(row: DaybookCreatedRow): DaybookCreated {
  return {
    authorName: row.author_name,
    code: row.entry_code,
    createdAt: row.created_at,
    entryDate: row.entry_date,
    entryNumber: row.entry_number,
    id: row.entry_id,
    typeKey: row.type_key,
    typeLabel: row.type_label,
    version: row.version,
  };
}

export function toDaybookUpdated(row: DaybookUpdatedRow): DaybookUpdated {
  return {
    contentChanged: row.content_changed,
    contentRevision: row.content_revision,
    version: row.version,
  };
}
