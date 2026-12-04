import "server-only";
import { randomUUID } from "node:crypto";
import { LOT_IMAGE_BUCKET, LOT_IMAGE_SIGNED_URL_SECONDS } from "@/constants/lot-images";
import { removeImageObjects, type SniffedImage, signImagePaths } from "@/lib/images/storage";

/** The object path carries no lot id: a new lot has none until its images are saved with it. */
export function newLotImagePath(extension: SniffedImage["extension"]): string {
  return `lots/${randomUUID()}.${extension}`;
}

/** Signed URLs for stored objects, keyed by path. Throws when any of them cannot be signed. */
export async function signLotImagePaths(paths: readonly string[]): Promise<Map<string, string>> {
  return await signImagePaths(LOT_IMAGE_BUCKET, paths, {
    expiresInSeconds: LOT_IMAGE_SIGNED_URL_SECONDS,
    failureMessage: "Lot image URLs could not be signed.",
  });
}

/** Returns the failure, not a throw, so a removal that fails after a saved write does not fail the save. */
export async function removeLotImageObjects(
  paths: readonly string[]
): Promise<{ message: string } | null> {
  return await removeImageObjects(LOT_IMAGE_BUCKET, paths);
}
