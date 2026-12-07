import { z } from "zod";
import { logDatabaseError } from "@/lib/api/log-database-error";
import { createErrorResponse, createSuccessResponse } from "@/lib/api-utils";
import { authorizeMember } from "@/lib/auth/require-member";
import { hasSameOrigin } from "@/lib/auth/require-same-origin";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { FactoryFormContextInput } from "@/types/factory-form-context";

const quarrySchema = z.object({
  abbreviation: z.string(),
  highest_serial: z.number().int().nonnegative(),
  opening_number: z.number().int().positive().nullable(),
  quarry_id: z.uuid(),
});

const formContextSchema = z.object({
  next_purchase_id: z.string(),
  quarries: z.array(quarrySchema),
});

function noStore<T extends Response>(response: T): T {
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

function isSameOriginRead(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (origin !== null) return origin === new URL(request.url).origin && hasSameOrigin(request);
  return request.headers.get("sec-fetch-site") === "same-origin";
}

export async function GET(request: Request) {
  if (!isSameOriginRead(request))
    return noStore(createErrorResponse("FORBIDDEN", "Not authorized.", 403));
  const authorization = await authorizeMember();
  if (authorization.error) return noStore(authorization.error);
  if (request.headers.get("X-Expected-User-Id") !== authorization.session.userId) {
    return noStore(
      createErrorResponse("FORBIDDEN", "The active account changed. Reload and try again.", 403)
    );
  }

  const params = new URL(request.url).searchParams;
  if ([...params.keys()].length > 0) {
    return noStore(createErrorResponse("VALIDATION_ERROR", "Invalid purchase form parameters."));
  }

  const supabase = await createServerSupabaseClient();
  const [{ data, error }, recheck] = await Promise.all([
    supabase.rpc("get_purchase_form_context"),
    authorizeMember(),
  ]);
  if (recheck.error) return noStore(recheck.error);
  if (recheck.session.userId !== authorization.session.userId) {
    return noStore(createErrorResponse("FORBIDDEN", "Not authorized.", 403));
  }

  if (error || data === null) {
    logDatabaseError({
      error: error ?? { message: "get_purchase_form_context returned no data" },
      method: request.method,
      route: "/api/purchases/form-context",
      userId: authorization.session.userId,
    });
    return noStore(
      createErrorResponse("DATABASE_ERROR", "The purchase form could not be loaded.", 500)
    );
  }

  const parsed = formContextSchema.safeParse(data);
  if (!parsed.success) {
    logDatabaseError({
      error: { message: "get_purchase_form_context returned no usable body" },
      method: request.method,
      route: "/api/purchases/form-context",
      userId: authorization.session.userId,
    });
    return noStore(
      createErrorResponse("DATABASE_ERROR", "The purchase form could not be loaded.", 500)
    );
  }

  return noStore(
    createSuccessResponse<FactoryFormContextInput>({
      nextPurchaseId: parsed.data.next_purchase_id,
      quarries: parsed.data.quarries.map((quarry) => ({
        abbreviation: quarry.abbreviation,
        highestSerial: quarry.highest_serial,
        openingNumber: quarry.opening_number === null ? null : String(quarry.opening_number),
        quarryId: quarry.quarry_id,
      })),
    })
  );
}
