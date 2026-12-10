import "server-only";
import { randomUUID } from "node:crypto";
import { PROFILE_AVATAR_BUCKET, PROFILE_AVATAR_SIGNED_URL_SECONDS } from "@/constants/profiles";
import { logDatabaseError } from "@/lib/api/log-database-error";
import { removeImageObjects, type SniffedImage, signImagePaths } from "@/lib/images/storage";
import { supabaseAdmin } from "@/lib/supabase/admin";

/** Where a request is logged when its picture cannot be signed or removed. */
export interface AvatarLogContext {
  method: string;
  route: string;
  userId: string;
}

/** A new object name. The save route generates it, so the database never names an unknown object. */
export function newAvatarPath(extension: SniffedImage["extension"]): string {
  return `avatars/${randomUUID()}.${extension}`;
}

/** Stores one picture under its new name. The save writes the name only after this succeeds. */
export async function uploadAvatarObject(
  path: string,
  bytes: Uint8Array,
  contentType: SniffedImage["contentType"]
): Promise<{ message: string } | null> {
  const { error } = await supabaseAdmin.storage
    .from(PROFILE_AVATAR_BUCKET)
    .upload(path, bytes, { contentType, upsert: false });
  return error ? { message: error.message } : null;
}

/** Signed links for stored pictures, keyed by path, in one storage call. Throws when one cannot be signed. */
export async function signAvatarPaths(paths: readonly string[]): Promise<Map<string, string>> {
  return await signImagePaths(PROFILE_AVATAR_BUCKET, [...new Set(paths)], {
    expiresInSeconds: PROFILE_AVATAR_SIGNED_URL_SECONDS,
    failureMessage: "Profile pictures could not be signed.",
  });
}

/**
 * The links for a response's pictures. A picture that cannot be signed is logged and left out, so
 * its owner shows initials: a missing picture never fails the page that names it.
 */
export async function signProfileAvatars(
  paths: readonly string[],
  context: AvatarLogContext
): Promise<Map<string, string>> {
  try {
    return await signAvatarPaths(paths);
  } catch (cause) {
    logDatabaseError({
      context: { phase: "sign profile pictures" },
      error: { message: cause instanceof Error ? cause.message : "signing failed" },
      method: context.method,
      route: context.route,
      userId: context.userId,
    });
    return new Map();
  }
}

/** Returns the failure, not a throw, so a removal that fails after a saved write does not fail it. */
export async function removeAvatarObjects(
  paths: readonly string[]
): Promise<{ message: string } | null> {
  return await removeImageObjects(PROFILE_AVATAR_BUCKET, paths);
}
