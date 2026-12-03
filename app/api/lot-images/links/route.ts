import { z } from "zod";
import { LOT_IMAGE_MAX_COUNT, LOT_IMAGE_PATH_PATTERN } from "@/constants/lot-images";
import { logDatabaseError } from "@/lib/api/log-database-error";
import { createErrorResponse, createSuccessResponse } from "@/lib/api-utils";
import { authorizeMember } from "@/lib/auth/require-member";
import { hasSameOrigin } from "@/lib/auth/require-same-origin";
import { signLotImagePaths } from "@/lib/lot-images/storage";

const ROUTE = "/api/lot-images/links";

const linksRequestSchema = z.strictObject({
  storagePaths: z.array(z.string().regex(LOT_IMAGE_PATH_PATTERN)).max(LOT_IMAGE_MAX_COUNT),
});

function noStore<T extends Response>(response: T): T {
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

/**
 * Signed links for the stored images a draft names. A draft keeps only their paths, so a resumed
 * draft reads its links here; the browser never reads Storage itself.
 */
export async function POST(request: Request) {
  if (!hasSameOrigin(request) || request.headers.get("origin") !== new URL(request.url).origin) {
    return noStore(createErrorResponse("FORBIDDEN", "Not authorized.", 403));
  }
  const authorization = await authorizeMember();
  if (authorization.error) return noStore(authorization.error);
  if (request.headers.get("X-Expected-User-Id") !== authorization.session.userId) {
    return noStore(
      createErrorResponse("FORBIDDEN", "The active account changed. Reload and try again.", 403)
    );
  }

  const parsed = linksRequestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return noStore(createErrorResponse("VALIDATION_ERROR", "Lot image links could not be read."));
  }
  const paths = [...new Set(parsed.data.storagePaths)];

  let signed: Map<string, string>;
  try {
    signed = await signLotImagePaths(paths);
  } catch (cause) {
    logDatabaseError({
      error: { message: cause instanceof Error ? cause.message : "signing failed" },
      method: request.method,
      route: ROUTE,
      userId: authorization.session.userId,
    });
    return noStore(
      createErrorResponse("SERVER_ERROR", "Lot image links could not be loaded.", 500)
    );
  }

  const recheck = await authorizeMember();
  if (recheck.error) return noStore(recheck.error);
  if (recheck.session.userId !== authorization.session.userId) {
    return noStore(createErrorResponse("FORBIDDEN", "Not authorized.", 403));
  }

  return noStore(createSuccessResponse(Object.fromEntries(signed)));
}
