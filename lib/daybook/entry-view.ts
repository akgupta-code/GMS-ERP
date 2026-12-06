import type {
  DaybookAttention,
  DaybookEntry,
  DaybookEntryDetail,
  DaybookRevision,
} from "@/types/daybook";

/**
 * The row after this administrator's view recorded the entry's current content. The database stores
 * the content revision as viewed, so the entry no longer counts as changed or unviewed.
 */
export function entryAfterView<T extends DaybookEntry>(entry: T): T {
  return { ...entry, changedSinceView: false, viewed: true };
}

/**
 * Whether a list filtered by `attention` still holds the entry after a view. A view takes an entry
 * out of `changed` and `unviewed`; the other filters do not depend on the view.
 */
export function keepsAttention(entry: DaybookEntry, attention: DaybookAttention | null): boolean {
  if (attention === "changed") return entry.changedSinceView === true;
  if (attention === "unviewed") return entry.viewed === false;
  return true;
}

/**
 * The detail after the view. The recorded view is the current content, so the last view's snapshot is
 * the current content too, as `get_daybook_entry` returns it.
 */
export function detailAfterView(
  detail: DaybookEntryDetail,
  viewedRevision: number
): DaybookEntryDetail {
  const current: DaybookRevision = {
    description: detail.description,
    editedAt: detail.editedAt,
    particulars: detail.particulars,
    photos: detail.photos,
    revision: detail.contentRevision,
    typeKey: detail.typeKey,
    typeLabel: detail.typeLabel,
  };
  return {
    ...detail,
    changedSinceView: false,
    lastView: { snapshot: current, viewedRevision },
  };
}
