import "server-only";
import { supabaseAdmin } from "@/lib/supabase/admin";

/** A stored image format: the content type it is served with and the extension of its object name. */
export interface SniffedImage {
  contentType: "image/jpeg" | "image/png" | "image/webp";
  extension: "jpg" | "png" | "webp";
}

export interface SignImagePathsOptions {
  expiresInSeconds: number;
  /** Thrown when any path cannot be signed, so a response never shows an image without its link. */
  failureMessage: string;
}

const JPEG_SIGNATURE = [0xff, 0xd8, 0xff];
const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const RIFF_SIGNATURE = [0x52, 0x49, 0x46, 0x46];
const WEBP_TAG = "WEBP";

function startsWith(bytes: Uint8Array, signature: readonly number[]): boolean {
  return signature.every((byte, index) => bytes[index] === byte);
}

/** Reads the format from the leading bytes, so a mislabelled or renamed file is refused. */
export function sniffImage(bytes: Uint8Array): SniffedImage | null {
  if (startsWith(bytes, JPEG_SIGNATURE)) return { contentType: "image/jpeg", extension: "jpg" };
  if (startsWith(bytes, PNG_SIGNATURE)) return { contentType: "image/png", extension: "png" };
  const isWebp =
    startsWith(bytes, RIFF_SIGNATURE) && String.fromCharCode(...bytes.subarray(8, 12)) === WEBP_TAG;
  return isWebp ? { contentType: "image/webp", extension: "webp" } : null;
}

/** Signed URLs for stored objects in one bucket, keyed by path, in one storage call. */
export async function signImagePaths(
  bucket: string,
  paths: readonly string[],
  options: SignImagePathsOptions
): Promise<Map<string, string>> {
  const signed = new Map<string, string>();
  if (paths.length === 0) return signed;
  const { data, error } = await supabaseAdmin.storage
    .from(bucket)
    .createSignedUrls([...paths], options.expiresInSeconds);
  if (error || data === null) throw new Error(options.failureMessage);
  for (const entry of data) {
    if (entry.error || entry.path === null || entry.signedUrl === null) {
      throw new Error(options.failureMessage);
    }
    signed.set(entry.path, entry.signedUrl);
  }
  return signed;
}

/** Returns the failure, not a throw, so a removal that fails after a saved write does not fail it. */
export async function removeImageObjects(
  bucket: string,
  paths: readonly string[]
): Promise<{ message: string } | null> {
  if (paths.length === 0) return null;
  const { error } = await supabaseAdmin.storage.from(bucket).remove([...paths]);
  return error ? { message: error.message } : null;
}
