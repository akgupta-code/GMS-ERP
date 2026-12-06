import { fetchClient } from "@/lib/api-utils";
import type {
  DaybookCreateInput,
  DaybookDoneInput,
  DaybookNoteInput,
  DaybookUpdateInput,
} from "@/lib/validations/daybook";
import type {
  DaybookAttentionCounts,
  DaybookCreated,
  DaybookEntryDetail,
  DaybookEntryLookup,
  DaybookFeedCursor,
  DaybookFeedFilters,
  DaybookFeedPage,
  DaybookFilterOptions,
  DaybookHistoryCleared,
  DaybookHistoryPage,
  DaybookHistoryParams,
  DaybookPhotoUpload,
  DaybookType,
  DaybookUpdated,
  DaybookVersioned,
  DaybookViewed,
} from "@/types/daybook";

function userHeaders(userId: string): HeadersInit {
  return { "X-Expected-User-Id": userId };
}

/** Sets each non-empty value on the query string; an empty or null filter is left off the request. */
function setFilterParams(query: URLSearchParams, values: Record<string, string | null>): void {
  for (const [name, value] of Object.entries(values)) {
    if (value) query.set(name, value);
  }
}

/** The pending feed, one page at a time. `cursor` is the previous page's `nextCursor`. */
export function fetchDaybookFeed(
  userId: string,
  limit: number,
  cursor: DaybookFeedCursor | undefined,
  filters: DaybookFeedFilters,
  signal?: AbortSignal
): Promise<DaybookFeedPage> {
  const params = new URLSearchParams({ limit: String(limit) });
  if (cursor) {
    params.set("before", cursor.before);
    params.set("beforeId", cursor.beforeId);
  }
  setFilterParams(params, {
    attention: filters.attention,
    author: filters.authorId,
    onOrBefore: filters.onOrBefore,
    q: filters.search,
    type: filters.typeKey,
  });
  return fetchClient(`/api/daybook?${params}`, {
    cache: "no-store",
    headers: userHeaders(userId),
    signal,
  });
}

/** Done entries for administrators, one page at a time. */
export function fetchDaybookHistory(
  userId: string,
  params: DaybookHistoryParams,
  signal?: AbortSignal
): Promise<DaybookHistoryPage> {
  const query = new URLSearchParams({
    page: String(params.page),
    pageSize: String(params.pageSize),
  });
  setFilterParams(query, {
    author: params.authorId,
    from: params.from,
    q: params.search,
    to: params.to,
    type: params.typeKey,
  });
  return fetchClient(`/api/daybook/history?${query}`, {
    cache: "no-store",
    headers: userHeaders(userId),
    signal,
  });
}

/** The feed and History filter choices. */
export function fetchDaybookFilterOptions(
  userId: string,
  signal?: AbortSignal
): Promise<DaybookFilterOptions> {
  return fetchClient("/api/daybook/filter-options", {
    cache: "no-store",
    headers: userHeaders(userId),
    signal,
  });
}

/** Administrator only: the pending entries each attention filter would show. */
export function fetchDaybookAttentionCounts(
  userId: string,
  signal?: AbortSignal
): Promise<DaybookAttentionCounts> {
  return fetchClient("/api/daybook/attention-counts", {
    cache: "no-store",
    headers: userHeaders(userId),
    signal,
  });
}

/** The active entry types, in order. */
export function fetchDaybookFormContext(
  userId: string,
  signal?: AbortSignal
): Promise<DaybookType[]> {
  return fetchClient("/api/daybook/form-context", {
    cache: "no-store",
    headers: userHeaders(userId),
    signal,
  });
}

/** One entry in full, for the detail sheet. */
export function fetchDaybookEntry(
  userId: string,
  entryId: string,
  signal?: AbortSignal
): Promise<DaybookEntryDetail> {
  return fetchClient(`/api/daybook/${encodeURIComponent(entryId)}`, {
    cache: "no-store",
    headers: userHeaders(userId),
    signal,
  });
}

/** The entry a `DBK-n` reference number names, as the feed or History would show it to this member. */
export function fetchDaybookEntryLookup(
  userId: string,
  number: number,
  signal?: AbortSignal
): Promise<DaybookEntryLookup> {
  return fetchClient(`/api/daybook/lookup?${new URLSearchParams({ number: String(number) })}`, {
    cache: "no-store",
    headers: userHeaders(userId),
    signal,
  });
}

/** Logs an entry. The `requestId` makes a retry return the same entry. */
export function createDaybookEntry(
  userId: string,
  input: DaybookCreateInput
): Promise<DaybookCreated> {
  return fetchClient("/api/daybook", {
    body: JSON.stringify(input),
    cache: "no-store",
    headers: userHeaders(userId),
    method: "POST",
  });
}

/** Edits a pending entry. The version is the entry's own concurrency token. */
export function updateDaybookEntry(
  userId: string,
  entryId: string,
  input: DaybookUpdateInput
): Promise<DaybookUpdated> {
  return fetchClient(`/api/daybook/${encodeURIComponent(entryId)}`, {
    body: JSON.stringify(input),
    cache: "no-store",
    headers: userHeaders(userId),
    method: "PATCH",
  });
}

export function deleteDaybookEntry(
  userId: string,
  entryId: string,
  version: number
): Promise<void> {
  const query = new URLSearchParams({ version: String(version) });
  return fetchClient(`/api/daybook/${encodeURIComponent(entryId)}?${query}`, {
    cache: "no-store",
    headers: userHeaders(userId),
    method: "DELETE",
  });
}

/** Administrator only: writes the accounting note. */
export function saveDaybookNote(
  userId: string,
  entryId: string,
  input: DaybookNoteInput
): Promise<DaybookVersioned> {
  return fetchClient(`/api/daybook/${encodeURIComponent(entryId)}/note`, {
    body: JSON.stringify(input),
    cache: "no-store",
    headers: userHeaders(userId),
    method: "PUT",
  });
}

/** Administrator only: marks a pending entry done. */
export function markDaybookDone(
  userId: string,
  entryId: string,
  input: DaybookDoneInput
): Promise<DaybookVersioned> {
  return fetchClient(`/api/daybook/${encodeURIComponent(entryId)}/done`, {
    body: JSON.stringify(input),
    cache: "no-store",
    headers: userHeaders(userId),
    method: "POST",
  });
}

/** Administrator only: returns a done entry to the pending feed. */
export function reopenDaybookEntry(
  userId: string,
  entryId: string,
  version: number
): Promise<DaybookVersioned> {
  return fetchClient(`/api/daybook/${encodeURIComponent(entryId)}/reopen`, {
    body: JSON.stringify({ version }),
    cache: "no-store",
    headers: userHeaders(userId),
    method: "POST",
  });
}

/** Administrator only: deletes every done entry and its photos at once. Pending entries are kept. */
export function clearDaybookHistory(userId: string): Promise<DaybookHistoryCleared> {
  return fetchClient("/api/daybook/history/clear", {
    cache: "no-store",
    headers: userHeaders(userId),
    method: "POST",
  });
}

/** Administrator only: records that this administrator has seen the entry's current content. */
export function recordDaybookView(userId: string, entryId: string): Promise<DaybookViewed> {
  return fetchClient(`/api/daybook/${encodeURIComponent(entryId)}/view`, {
    cache: "no-store",
    headers: userHeaders(userId),
    method: "POST",
  });
}

/** Stores one compressed photo; the entry save then names the returned path. */
export function uploadDaybookPhoto(userId: string, photo: Blob): Promise<DaybookPhotoUpload> {
  return fetchClient("/api/daybook-photos", {
    body: photo,
    cache: "no-store",
    headers: { "Content-Type": photo.type, ...userHeaders(userId) },
    method: "POST",
  });
}
