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

/** Whether the photos are the same set in a different order: no photo added or removed, only moved. */
export function daybookPhotosReordered(earlier: DaybookPhoto[], current: DaybookPhoto[]): boolean {
  const earlierPaths = earlier.map((photo) => photo.storagePath);
  const currentPaths = current.map((photo) => photo.storagePath);
  if (earlierPaths.join("\n") === currentPaths.join("\n")) return false;
  return [...earlierPaths].sort().join("\n") === [...currentPaths].sort().join("\n");
}

function photosAfter(viewed: DaybookContent, current: DaybookContent): string {
  if (daybookPhotosReordered(viewed.photos, current.photos)) return "Order changed";
  const same = viewed.photos.length === current.photos.length;
  return same ? `${photoCount(current.photos.length)}, changed` : photoCount(current.photos.length);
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
    changes.push({
      after: photosAfter(viewed, current),
      before: photoCount(viewed.photos.length),
      field: "photos",
    });
  }
  return changes;
}

/** A photo in the before-and-after comparison: kept in both, added since, or removed since. */
export type DaybookPhotoMark = "added" | "kept" | "removed";

export interface DaybookPhotoView {
  mark: DaybookPhotoMark;
  /** Whether a kept photo's place among the kept photos changed, so it reads as moved. */
  moved: boolean;
  photo: DaybookPhoto;
  /** The photo's place among the current photos, 1-based; `null` for a removed photo. */
  position: number | null;
  /** The photo's place in the earlier content, 1-based; `null` for an added photo. */
  wasPosition: number | null;
}

/**
 * The current photos in their current order, each marked added or kept and whether a kept one moved,
 * then the removed photos, dimmed. Matched by stored path. A kept photo moved when the kept photos no
 * longer sit in the order they had, so an added photo does not mark the photos around it as moved.
 */
export function daybookPhotoMarks(
  earlier: DaybookPhoto[],
  current: DaybookPhoto[]
): DaybookPhotoView[] {
  const earlierPlace = new Map(earlier.map((photo, index) => [photo.storagePath, index + 1]));
  const currentPaths = new Set(current.map((photo) => photo.storagePath));
  const keptBefore = earlier
    .map((photo) => photo.storagePath)
    .filter((path) => currentPaths.has(path));
  const keptNow = current.filter((photo) => earlierPlace.has(photo.storagePath));
  const keptRank = new Map(keptNow.map((photo, rank) => [photo.storagePath, rank]));
  const views: DaybookPhotoView[] = current.map((photo, index) => {
    const wasPosition = earlierPlace.get(photo.storagePath) ?? null;
    const rank = keptRank.get(photo.storagePath);
    const moved = rank !== undefined && keptBefore[rank] !== photo.storagePath;
    return {
      mark: wasPosition === null ? "added" : "kept",
      moved,
      photo,
      position: index + 1,
      wasPosition,
    };
  });
  const removed: DaybookPhotoView[] = earlier
    .filter((photo) => !currentPaths.has(photo.storagePath))
    .map((photo) => ({
      mark: "removed",
      moved: false,
      photo,
      position: null,
      wasPosition: earlierPlace.get(photo.storagePath) ?? null,
    }));
  return [...views, ...removed];
}
