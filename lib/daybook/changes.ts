import type { DaybookPhoto, DaybookRevision } from "@/types/daybook";

export type DaybookChangeField = "description" | "particulars" | "photos" | "type";

/** One field that differs between the content an administrator viewed and the current content. */
export interface DaybookChange {
  after: string;
  /** The type's key before and after, for a type change, so each side can show its icon. */
  afterTypeKey?: string;
  before: string;
  beforeTypeKey?: string;
  field: DaybookChangeField;
}

/** The content fields a change can touch. */
export type DaybookContent = Pick<
  DaybookRevision,
  "description" | "particulars" | "photos" | "typeKey" | "typeLabel"
>;

function photoCount(count: number): string {
  return `${count} ${count === 1 ? "photo" : "photos"}`;
}

/**
 * The fields that differ between the viewed content and the current content. Photos count as
 * changed when their stored paths differ in set or order.
 */
export function describeChanges(viewed: DaybookContent, current: DaybookContent): DaybookChange[] {
  const changes: DaybookChange[] = [];
  if (viewed.typeKey !== current.typeKey) {
    changes.push({
      after: current.typeLabel,
      afterTypeKey: current.typeKey,
      before: viewed.typeLabel,
      beforeTypeKey: viewed.typeKey,
      field: "type",
    });
  }
  if (viewed.particulars !== current.particulars) {
    changes.push({ after: current.particulars, before: viewed.particulars, field: "particulars" });
  }
  if (viewed.description !== current.description) {
    changes.push({ after: current.description, before: viewed.description, field: "description" });
  }
  const viewedPaths = viewed.photos.map((photo) => photo.storagePath).join("\n");
  const currentPaths = current.photos.map((photo) => photo.storagePath).join("\n");
  if (viewedPaths !== currentPaths) {
    const same = viewed.photos.length === current.photos.length;
    changes.push({
      after: same
        ? `${photoCount(current.photos.length)}, changed`
        : photoCount(current.photos.length),
      before: photoCount(viewed.photos.length),
      field: "photos",
    });
  }
  return changes;
}

/** A photo in the before-and-after comparison: kept in both, added since, or removed since. */
export type DaybookPhotoMark = "added" | "kept" | "removed";

export interface DaybookPhotoTile {
  mark: DaybookPhotoMark;
  photo: DaybookPhoto;
}

/**
 * The union of the earlier and current photos, matched by stored path. The current photos come first in
 * their own order; the removed ones follow. A reordering alone marks nothing.
 */
export function daybookPhotoTiles(
  earlier: DaybookPhoto[],
  current: DaybookPhoto[]
): DaybookPhotoTile[] {
  const earlierPaths = new Set(earlier.map((photo) => photo.storagePath));
  const currentPaths = new Set(current.map((photo) => photo.storagePath));
  const kept: DaybookPhotoTile[] = current.map((photo) => ({
    mark: earlierPaths.has(photo.storagePath) ? "kept" : "added",
    photo,
  }));
  const removed: DaybookPhotoTile[] = earlier
    .filter((photo) => !currentPaths.has(photo.storagePath))
    .map((photo) => ({ mark: "removed", photo }));
  return [...kept, ...removed];
}
