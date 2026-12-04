import { DAYBOOK_PHOTO_BUCKET, DAYBOOK_PHOTO_MAX_BYTES } from "@/constants/daybook";
import { noStore } from "@/lib/api/daybook-request";
import { logDatabaseError } from "@/lib/api/log-database-error";
import { authorizeMemberWrite } from "@/lib/api/master-request";
import { readBodyBytes } from "@/lib/api/read-body";
import { createErrorResponse, createSuccessResponse } from "@/lib/api-utils";
import {
  newDaybookPhotoPath,
  removeDaybookPhotoObjects,
  signDaybookPhotoPaths,
} from "@/lib/daybook/storage";
import { sniffImage } from "@/lib/images/storage";
import { supabaseAdmin } from "@/lib/supabase/admin";

const ROUTE = "/api/daybook-photos";

/**
 * Stores one day book photo before the entry write that names it. The body is the raw image; the
 * server checks the bytes itself. The entry write stores the returned path, never the bytes.
 */
export async function POST(request: Request) {
  // Any active member may attach a photo; the entry write decides who may keep it.
  const authorization = await authorizeMemberWrite(request);
  if (authorization.error) return noStore(authorization.error);

  const declaredLength = Number(request.headers.get("content-length") ?? 0);
  if (declaredLength > DAYBOOK_PHOTO_MAX_BYTES) {
    return noStore(createErrorResponse("VALIDATION_ERROR", "Choose a smaller photo.", 413));
  }
  const { bytes, tooLarge } = await readBodyBytes(request, DAYBOOK_PHOTO_MAX_BYTES);
  if (tooLarge) {
    return noStore(createErrorResponse("VALIDATION_ERROR", "Choose a smaller photo.", 413));
  }
  if (bytes.byteLength === 0) {
    return noStore(createErrorResponse("VALIDATION_ERROR", "Choose a photo to add."));
  }
  const photo = sniffImage(bytes);
  if (photo === null) {
    return noStore(createErrorResponse("VALIDATION_ERROR", "Choose a JPEG, PNG or WebP image."));
  }

  const path = newDaybookPhotoPath(photo.extension);
  const { error: uploadError } = await supabaseAdmin.storage
    .from(DAYBOOK_PHOTO_BUCKET)
    .upload(path, bytes, { contentType: photo.contentType, upsert: false });
  if (uploadError) {
    logDatabaseError({
      error: { message: uploadError.message },
      method: request.method,
      route: ROUTE,
      userId: authorization.session.userId,
    });
    return noStore(createErrorResponse("SERVER_ERROR", "Photo could not be saved.", 500));
  }

  // The object exists before the entry write names it. If its link cannot be signed, the upload is
  // undone here, because nothing else knows the path.
  const url = await signDaybookPhotoPaths([path]).then(
    (signed) => signed.get(path),
    () => undefined
  );
  if (url === undefined) {
    const removal = await removeDaybookPhotoObjects([path]);
    if (removal) {
      logDatabaseError({
        error: removal,
        method: request.method,
        route: ROUTE,
        userId: authorization.session.userId,
      });
    }
    return noStore(createErrorResponse("SERVER_ERROR", "Photo could not be saved.", 500));
  }

  return noStore(createSuccessResponse({ storagePath: path, url }, 201));
}
