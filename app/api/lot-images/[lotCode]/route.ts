import { logDatabaseError } from "@/lib/api/log-database-error";
import { createErrorResponse, createSuccessResponse } from "@/lib/api-utils";
import { authorizeMember } from "@/lib/auth/require-member";
import { hasSameOrigin } from "@/lib/auth/require-same-origin";
import { signLotImagePaths } from "@/lib/lot-images/storage";
import { type LotImageReadRow, lotImagesFromRows } from "@/lib/mappers/lot";
import { createServerSupabaseClient } from "@/lib/supabase/server";

interface LotImagesRouteContext {
  params: Promise<{ lotCode: string }>;
}

const ROUTE = "/api/lot-images/[lotCode]";
const LOT_CODE_PATTERN = /^LOT-(0*[1-9]\d*)$/;

function noStore<T extends Response>(response: T): T {
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

function isSameOriginRead(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (origin !== null) return origin === new URL(request.url).origin && hasSameOrigin(request);
  return request.headers.get("sec-fetch-site") === "same-origin";
}

/** The images of one lot, with signed URLs for the stored ones; requested when a lot opens. */
export async function GET(request: Request, { params }: LotImagesRouteContext) {
  if (!isSameOriginRead(request))
    return noStore(createErrorResponse("FORBIDDEN", "Not authorized.", 403));
  const authorization = await authorizeMember();
  if (authorization.error) return noStore(authorization.error);
  if (request.headers.get("X-Expected-User-Id") !== authorization.session.userId) {
    return noStore(
      createErrorResponse("FORBIDDEN", "The active account changed. Reload and try again.", 403)
    );
  }

  const { lotCode } = await params;
  if (!LOT_CODE_PATTERN.test(lotCode)) {
    return noStore(createErrorResponse("NOT_FOUND", "Lot not found.", 404));
  }
  const lotNumber = Number(lotCode.slice("LOT-".length));

  const supabase = await createServerSupabaseClient();
  const [{ data, error }, recheck] = await Promise.all([
    supabase.rpc("list_lot_images_for", { p_lot_number: lotNumber }),
    authorizeMember(),
  ]);
  if (recheck.error) return noStore(recheck.error);
  if (recheck.session.userId !== authorization.session.userId) {
    return noStore(createErrorResponse("FORBIDDEN", "Not authorized.", 403));
  }
  if (error || data === null) {
    logDatabaseError({
      error: error ?? { message: "list_lot_images_for returned no data" },
      method: request.method,
      route: ROUTE,
      userId: authorization.session.userId,
    });
    return noStore(createErrorResponse("DATABASE_ERROR", "Lot images could not be loaded.", 500));
  }

  const rows = data as unknown as LotImageReadRow[];
  const storedPaths = rows.flatMap((row) => (row.storage_path === null ? [] : [row.storage_path]));
  let signedUrls: Map<string, string>;
  try {
    signedUrls = await signLotImagePaths(storedPaths);
  } catch (cause) {
    logDatabaseError({
      error: { message: cause instanceof Error ? cause.message : "signing failed" },
      method: request.method,
      route: ROUTE,
      userId: authorization.session.userId,
    });
    return noStore(createErrorResponse("SERVER_ERROR", "Lot images could not be loaded.", 500));
  }

  return noStore(createSuccessResponse(lotImagesFromRows(rows, signedUrls)));
}
