import { PROFILE_AVATAR_MAX_BYTES, PROFILE_REQUEST_MAX_BYTES } from "@/constants/profiles";
import { logDatabaseError, logDatabaseFailure } from "@/lib/api/log-database-error";
import {
  authorizeMemberRead,
  authorizeMemberWrite,
  confirmMemberRead,
} from "@/lib/api/master-request";
import { noStore } from "@/lib/api/no-store";
import { readBodyBytes } from "@/lib/api/read-body";
import { createErrorResponse, createSuccessResponse } from "@/lib/api-utils";
import { hasSameOriginRead } from "@/lib/auth/require-same-origin";
import { type SniffedImage, sniffImage } from "@/lib/images/storage";
import { type ProfileRow, toMyProfile } from "@/lib/mappers/profile";
import {
  type AvatarLogContext,
  newAvatarPath,
  removeAvatarObjects,
  signProfileAvatars,
  uploadAvatarObject,
} from "@/lib/profiles/storage";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { profileFormSchema } from "@/lib/validations/profile";
import type { MyProfile } from "@/types/profile";

const ROUTE = "/api/profile";

type ServerSupabaseClient = Awaited<ReturnType<typeof createServerSupabaseClient>>;

/** The row `set_my_profile` returns: the saved profile and the picture it replaced, if any. */
interface SetProfileRow extends ProfileRow {
  removed_avatar_path: string | null;
}

/** The text fields and the optional picture of one save. */
interface SaveRequest {
  displayName: string;
  photo: File | null;
  removePhoto: boolean;
}

/** A picked photo that has been read and sniffed as a stored image format. */
interface SniffedPicture {
  bytes: Uint8Array;
  image: SniffedImage;
}

function logContext(request: Request, userId: string): AvatarLogContext {
  return { method: request.method, route: ROUTE, userId };
}

function firstRow<T>(data: unknown): T | undefined {
  return Array.isArray(data) ? (data[0] as T | undefined) : undefined;
}

function invalidRequest(): Response {
  return createErrorResponse("VALIDATION_ERROR", "Invalid request.", 400);
}

/** A database failure: logged, and answered without the database's own message. */
function databaseFailure(error: unknown, context: AvatarLogContext, message: string): Response {
  return logDatabaseFailure(noStore(createErrorResponse("DATABASE_ERROR", message, 503)), {
    error,
    ...context,
  });
}

/** Removes a stored picture. A failure is logged, not returned: the save it follows has already succeeded. */
async function removeStoredPicture(path: string | null, context: AvatarLogContext): Promise<void> {
  if (path === null) return;
  const failure = await removeAvatarObjects([path]);
  if (failure) logDatabaseError({ error: failure, ...context });
}

/** The caller's profile with its picture link. A picture that cannot be signed is logged and shown as initials. */
async function presentProfile(
  row: ProfileRow | undefined,
  context: AvatarLogContext,
  email: string | null
): Promise<MyProfile> {
  const path = row?.profile_avatar_path ?? null;
  const urls = path ? await signProfileAvatars([path], context) : new Map<string, string>();
  return toMyProfile(row, path ? (urls.get(path) ?? null) : null, email);
}

/**
 * Reads the caller's own display name and picture. The picture is signed for one hour.
 */
export async function GET(request: Request) {
  if (!hasSameOriginRead(request)) {
    return noStore(createErrorResponse("FORBIDDEN", "Not authorized.", 403));
  }
  const authorization = await authorizeMemberRead(request);
  if (authorization.error) return noStore(authorization.error);
  const context = logContext(request, authorization.session.userId);

  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.rpc("get_my_profile");
  if (error) return databaseFailure(error, context, "Unable to load your profile.");

  const profile = await presentProfile(
    firstRow<ProfileRow>(data),
    context,
    authorization.session.email
  );
  const refusal = await confirmMemberRead(context.userId);
  if (refusal) return noStore(refusal);
  return noStore(createSuccessResponse(profile));
}

/**
 * Saves the caller's own display name and picture in one request. The body is `multipart/form-data`:
 * `displayName` (text, empty clears the name), `photo` (the cropped square, optional) and `removePhoto`
 * (`1` to clear the picture). With neither field, the current picture is kept.
 *
 * A new picture is stored first and named by the write. If the write is refused, the new picture is
 * removed. Once the write succeeds, the picture it replaced is removed; a failed removal is logged and
 * does not fail the save.
 */
export async function PUT(request: Request) {
  const authorization = await authorizeMemberWrite(request);
  if (authorization.error) return noStore(authorization.error);
  const context = logContext(request, authorization.session.userId);

  const save = await readSaveRequest(request);
  if (save instanceof Response) return noStore(save);
  const picture = await preparePicture(save.photo);
  if (picture instanceof Response) return noStore(picture);

  const supabase = await createServerSupabaseClient();
  const uploadedPath = picture ? await uploadPicture(picture, context) : null;
  if (uploadedPath instanceof Response) return noStore(uploadedPath);
  const avatarPath =
    uploadedPath ?? (save.removePhoto ? null : await keptPicturePath(supabase, context));
  if (avatarPath instanceof Response) return noStore(avatarPath);

  const row = await writeProfile(supabase, save.displayName, avatarPath, uploadedPath, context);
  if (row instanceof Response) return noStore(row);

  await removeStoredPicture(row.removed_avatar_path, context);
  return noStore(
    createSuccessResponse(await presentProfile(row, context, authorization.session.email))
  );
}

/** Reads the multipart save. Text fields are checked here; the picture is checked by `preparePicture`. */
async function readSaveRequest(request: Request): Promise<SaveRequest | Response> {
  const { bytes, tooLarge } = await readBodyBytes(request, PROFILE_REQUEST_MAX_BYTES);
  if (tooLarge) return createErrorResponse("VALIDATION_ERROR", "Choose a smaller photo.", 413);

  let form: FormData;
  try {
    const body = new Blob([bytes as Uint8Array<ArrayBuffer>]);
    form = await new Response(body, {
      headers: { "content-type": request.headers.get("content-type") ?? "" },
    }).formData();
  } catch {
    return invalidRequest();
  }

  const displayName = form.get("displayName");
  const photoField = form.get("photo");
  const removePhoto = form.get("removePhoto") === "1";
  if (typeof displayName !== "string") return invalidRequest();
  if (photoField !== null && !(photoField instanceof File)) return invalidRequest();

  const parsed = profileFormSchema.safeParse({ displayName, removePhoto });
  if (!parsed.success) {
    return createErrorResponse(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid profile.",
      400
    );
  }
  // An empty file part is what a browser sends when no photo was picked.
  const photo = photoField instanceof File && photoField.size > 0 ? photoField : null;
  if (photo !== null && removePhoto) return invalidRequest();
  return { displayName: parsed.data.displayName, photo, removePhoto };
}

/** Reads and checks the picked photo. Returns `null` when the save carries no photo. */
async function preparePicture(photo: File | null): Promise<SniffedPicture | null | Response> {
  if (photo === null) return null;
  if (photo.size > PROFILE_AVATAR_MAX_BYTES) {
    return createErrorResponse("VALIDATION_ERROR", "Choose a smaller photo.", 413);
  }
  const bytes = new Uint8Array(await photo.arrayBuffer());
  const image = sniffImage(bytes);
  if (image === null) {
    return createErrorResponse("VALIDATION_ERROR", "Choose a JPEG, PNG or WebP image.");
  }
  return { bytes, image };
}

/** Stores the picture under a new name. The name is written to the profile only after this succeeds. */
async function uploadPicture(
  picture: SniffedPicture,
  context: AvatarLogContext
): Promise<string | Response> {
  const path = newAvatarPath(picture.image.extension);
  const failure = await uploadAvatarObject(path, picture.bytes, picture.image.contentType);
  if (failure) {
    logDatabaseError({ error: failure, ...context });
    return createErrorResponse("SERVER_ERROR", "Profile picture could not be saved.", 500);
  }
  return path;
}

/**
 * The current picture, when the save keeps it. The write names it again, so the picture is neither
 * replaced nor removed.
 */
async function keptPicturePath(
  supabase: ServerSupabaseClient,
  context: AvatarLogContext
): Promise<string | null | Response> {
  const { data, error } = await supabase.rpc("get_my_profile");
  if (error) return databaseFailure(error, context, "Unable to save your profile.");
  return firstRow<ProfileRow>(data)?.profile_avatar_path ?? null;
}

/**
 * Writes the name and the picture name. A refused write removes the picture uploaded for it, so no
 * stored object is left that no profile names.
 */
async function writeProfile(
  supabase: ServerSupabaseClient,
  displayName: string,
  avatarPath: string | null,
  uploadedPath: string | null,
  context: AvatarLogContext
): Promise<SetProfileRow | Response> {
  const { data, error } = await supabase.rpc("set_my_profile", {
    p_avatar_path: avatarPath,
    p_display_name: displayName === "" ? null : displayName,
  });
  if (error) {
    await removeStoredPicture(uploadedPath, context);
    if (error.code === "42501") return createErrorResponse("FORBIDDEN", "Not authorized.", 403);
    if (error.code === "22023") return createErrorResponse("VALIDATION_ERROR", error.message, 400);
    return databaseFailure(error, context, "Unable to save your profile.");
  }
  const row = firstRow<SetProfileRow>(data);
  if (row) return row;
  await removeStoredPicture(uploadedPath, context);
  return databaseFailure(
    { message: "set_my_profile returned no row" },
    context,
    "Unable to save your profile."
  );
}
