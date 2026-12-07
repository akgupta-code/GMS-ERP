import { z } from "zod";
import { logDatabaseError, logDatabaseFailure } from "@/lib/api/log-database-error";
import { createErrorResponse, createSuccessResponse } from "@/lib/api-utils";
import { authorizeAdmin } from "@/lib/auth/require-admin";
import { purchaseEditFromRow } from "@/lib/mappers/purchase";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const blockCodeSchema = z.string().regex(/^[A-Z0-9]{2,8}-\d{1,16}(?:-\d{2})?$/);

interface PurchaseEditByBlockRouteContext {
  params: Promise<{ blockCode: string }>;
}

function noStore<T extends Response>(response: T): T {
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

/** Administrator only: the purchase a block belongs to, with every block, in one read. */
export async function GET(request: Request, { params }: PurchaseEditByBlockRouteContext) {
  const authorization = await authorizeAdmin();
  if (authorization.error) return noStore(authorization.error);
  if (request.headers.get("X-Expected-User-Id") !== authorization.session.userId) {
    return noStore(
      createErrorResponse("FORBIDDEN", "The active account changed. Reload and try again.", 403)
    );
  }

  const { blockCode } = await params;
  if (!blockCodeSchema.safeParse(blockCode).success) {
    return noStore(createErrorResponse("NOT_FOUND", "Purchase not found.", 404));
  }

  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.rpc("get_purchase_edit_by_block", {
    p_block_code: blockCode,
  });
  if (error) {
    const failure =
      error.code === "42501"
        ? createErrorResponse("FORBIDDEN", "Administrator access is required.", 403)
        : createErrorResponse("DATABASE_ERROR", "Purchase could not be loaded.", 500);
    return logDatabaseFailure(noStore(failure), {
      error,
      method: request.method,
      route: "/api/purchases/edit/[blockCode]",
      userId: authorization.session.userId,
    });
  }
  // The RPC returns null for an unknown block rather than raising.
  if (data === null) return noStore(createErrorResponse("NOT_FOUND", "Purchase not found.", 404));

  const purchase = purchaseEditFromRow(data);
  if (!purchase) {
    logDatabaseError({
      error: { message: "get_purchase_edit_by_block returned no usable body" },
      method: request.method,
      route: "/api/purchases/edit/[blockCode]",
      userId: authorization.session.userId,
    });
    return noStore(createErrorResponse("DATABASE_ERROR", "Purchase could not be loaded.", 500));
  }
  return noStore(createSuccessResponse(purchase));
}
