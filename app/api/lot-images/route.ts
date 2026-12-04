import { LOT_IMAGE_BUCKET, LOT_IMAGE_MAX_BYTES } from "@/constants/lot-images";
import { logDatabaseError } from "@/lib/api/log-database-error";
import { createErrorResponse, createSuccessResponse } from "@/lib/api-utils";
import { authorizeMember } from "@/lib/auth/require-member";
import { hasSameOrigin } from "@/lib/auth/require-same-origin";
import { sniffImage } from "@/lib/images/storage";
import {
  newLotImagePath,
  removeLotImageObjects,
  signLotImagePaths,
} from "@/lib/lot-images/storage";
import { supabaseAdmin } from "@/lib/supabase/admin";

const ROUTE = "/api/lot-images";

function noStore<T extends Response>(response: T): T {
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

/**
 * Stores one compressed image before the lot write that names it. The body is the raw image
 * (`Content-Type` set by the client), so the server checks the bytes themselves. The lot write
 * stores the returned path, not the bytes.
 */
export async function POST(request: Request) {
  if (!hasSameOrigin(request) || request.headers.get("origin") !== new URL(request.url).origin) {
    return noStore(createErrorResponse("FORBIDDEN", "Not authorized.", 403));
  }
  // Images are only ever saved with a lot, so the upload uses the guard of a lot write.
  const authorization = await authorizeMember();
  if (authorization.error) return noStore(authorization.error);
  if (request.headers.get("X-Expected-User-Id") !== authorization.session.userId) {
    return noStore(
      createErrorResponse("FORBIDDEN", "The active account changed. Reload and try again.", 403)
    );
  }

  const declaredLength = Number(request.headers.get("content-length") ?? 0);
  if (declaredLength > LOT_IMAGE_MAX_BYTES) {
    return noStore(createErrorResponse("VALIDATION_ERROR", "Choose a smaller image.", 413));
  }
  const bytes = new Uint8Array(await request.arrayBuffer());
  if (bytes.byteLength === 0) {
    return noStore(createErrorResponse("VALIDATION_ERROR", "Choose an image to add."));
  }
  if (bytes.byteLength > LOT_IMAGE_MAX_BYTES) {
    return noStore(createErrorResponse("VALIDATION_ERROR", "Choose a smaller image.", 413));
  }
  const image = sniffImage(bytes);
  if (image === null) {
    return noStore(createErrorResponse("VALIDATION_ERROR", "Choose a JPEG, PNG or WebP image."));
  }

  const path = newLotImagePath(image.extension);
  const { error: uploadError } = await supabaseAdmin.storage
    .from(LOT_IMAGE_BUCKET)
    .upload(path, bytes, { contentType: image.contentType, upsert: false });
  if (uploadError) {
    logDatabaseError({
      error: { message: uploadError.message },
      method: request.method,
      route: ROUTE,
      userId: authorization.session.userId,
    });
    return noStore(createErrorResponse("SERVER_ERROR", "Image could not be saved.", 500));
  }

  // The object exists before the lot write names it. If its URL cannot be signed, the upload is
  // undone here, because nothing else knows the path.
  const url = await signLotImagePaths([path]).then(
    (signed) => signed.get(path),
    () => undefined
  );
  if (url === undefined) {
    const removal = await removeLotImageObjects([path]);
    if (removal) {
      logDatabaseError({
        error: removal,
        method: request.method,
        route: ROUTE,
        userId: authorization.session.userId,
      });
    }
    return noStore(createErrorResponse("SERVER_ERROR", "Image could not be saved.", 500));
  }

  return noStore(createSuccessResponse({ storagePath: path, url }));
}
