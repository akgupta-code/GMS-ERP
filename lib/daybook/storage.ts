import "server-only";
import { randomUUID } from "node:crypto";
import { DAYBOOK_PHOTO_BUCKET, DAYBOOK_PHOTO_SIGNED_URL_SECONDS } from "@/constants/daybook";
import { removeImageObjects, type SniffedImage, signImagePaths } from "@/lib/images/storage";

/** A new object name. The upload route generates it, so the database never names an unknown object. */
export function newDaybookPhotoPath(extension: SniffedImage["extension"]): string {
  return `daybook/${randomUUID()}.${extension}`;
}

/**
 * Signed URLs for stored photos, keyed by path, in one storage call. Throws when any of them
 * cannot be signed, so a feed never shows a photo slot without its link.
 */
export async function signDaybookPhotoPaths(
  paths: readonly string[]
): Promise<Map<string, string>> {
  return await signImagePaths(DAYBOOK_PHOTO_BUCKET, [...new Set(paths)], {
    expiresInSeconds: DAYBOOK_PHOTO_SIGNED_URL_SECONDS,
    failureMessage: "Day book photo URLs could not be signed.",
  });
}

/** Returns the failure, not a throw, so a removal that fails after a saved write does not fail it. */
export async function removeDaybookPhotoObjects(
  paths: readonly string[]
): Promise<{ message: string } | null> {
  return await removeImageObjects(DAYBOOK_PHOTO_BUCKET, paths);
}
