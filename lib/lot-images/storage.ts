import "server-only";
import { randomUUID } from "node:crypto";
import { LOT_IMAGE_BUCKET, LOT_IMAGE_SIGNED_URL_SECONDS } from "@/constants/lot-images";
import { supabaseAdmin } from "@/lib/supabase/admin";

export interface SniffedLotImage {
  contentType: "image/jpeg" | "image/png" | "image/webp";
  extension: "jpg" | "png" | "webp";
}

const JPEG_SIGNATURE = [0xff, 0xd8, 0xff];
const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const RIFF_SIGNATURE = [0x52, 0x49, 0x46, 0x46];
const WEBP_TAG = "WEBP";

function startsWith(bytes: Uint8Array, signature: readonly number[]): boolean {
  return signature.every((byte, index) => bytes[index] === byte);
}

/** Reads the format from the leading bytes, so a mislabelled or renamed file is refused. */
export function sniffLotImage(bytes: Uint8Array): SniffedLotImage | null {
  if (startsWith(bytes, JPEG_SIGNATURE)) return { contentType: "image/jpeg", extension: "jpg" };
  if (startsWith(bytes, PNG_SIGNATURE)) return { contentType: "image/png", extension: "png" };
  const isWebp =
    startsWith(bytes, RIFF_SIGNATURE) && String.fromCharCode(...bytes.subarray(8, 12)) === WEBP_TAG;
  return isWebp ? { contentType: "image/webp", extension: "webp" } : null;
}

/** The object path carries no lot id: a new lot has none until its images are saved with it. */
export function newLotImagePath(extension: SniffedLotImage["extension"]): string {
  return `lots/${randomUUID()}.${extension}`;
}

/** Signed URLs for stored objects, keyed by path. Throws when any of them cannot be signed. */
export async function signLotImagePaths(paths: readonly string[]): Promise<Map<string, string>> {
  const signed = new Map<string, string>();
  if (paths.length === 0) return signed;
  const { data, error } = await supabaseAdmin.storage
    .from(LOT_IMAGE_BUCKET)
    .createSignedUrls([...paths], LOT_IMAGE_SIGNED_URL_SECONDS);
  if (error || data === null) throw new Error("Lot image URLs could not be signed.");
  for (const entry of data) {
    if (entry.error || entry.path === null || entry.signedUrl === null) {
      throw new Error("Lot image URLs could not be signed.");
    }
    signed.set(entry.path, entry.signedUrl);
  }
  return signed;
}

/** Returns the failure, not a throw, so a removal that fails after a saved write does not fail the save. */
export async function removeLotImageObjects(
  paths: readonly string[]
): Promise<{ message: string } | null> {
  if (paths.length === 0) return null;
  const { error } = await supabaseAdmin.storage.from(LOT_IMAGE_BUCKET).remove([...paths]);
  return error ? { message: error.message } : null;
}
