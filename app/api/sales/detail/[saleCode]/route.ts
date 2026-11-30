import { z } from "zod";
import { logDatabaseFailure } from "@/lib/api/log-database-error";
import { createErrorResponse, createSuccessResponse } from "@/lib/api-utils";
import { authorizeMember } from "@/lib/auth/require-member";
import { hasSameOrigin } from "@/lib/auth/require-same-origin";
import { mapSaleDetail } from "@/lib/mappers/sale-detail";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { saleDetailSchema } from "@/lib/validations/sale-booking-detail";

interface SaleDetailRouteContext {
  params: Promise<{ saleCode: string }>;
}

const SALE_PREFIX = /^#?SAL-/;

const SALE_CODE = z
  .string()
  .regex(/^#?SAL-(0*[1-9]\d*)$/)
  .transform((value) => Number(value.replace(SALE_PREFIX, "")));

const notFoundError = () => createErrorResponse("NOT_FOUND", "Sale not found.", 404);

function noStore<T extends Response>(response: T): T {
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

function isSameOriginRead(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (origin !== null) return origin === new URL(request.url).origin && hasSameOrigin(request);
  return request.headers.get("sec-fetch-site") === "same-origin";
}

function hasExpectedUser(request: Request, userId: string): boolean {
  return request.headers.get("X-Expected-User-Id") === userId;
}

export async function GET(request: Request, { params }: SaleDetailRouteContext) {
  if (!isSameOriginRead(request))
    return noStore(createErrorResponse("FORBIDDEN", "Not authorized.", 403));
  const authorization = await authorizeMember();
  if (authorization.error) return noStore(authorization.error);
  if (!hasExpectedUser(request, authorization.session.userId)) {
    return noStore(
      createErrorResponse("FORBIDDEN", "The active account changed. Reload and try again.", 403)
    );
  }

  if ([...new URL(request.url).searchParams.keys()].length > 0) {
    return noStore(createErrorResponse("VALIDATION_ERROR", "Invalid sale detail parameters."));
  }

  const { saleCode } = await params;
  const parsedCode = SALE_CODE.safeParse(saleCode);
  if (!(parsedCode.success && Number.isSafeInteger(parsedCode.data))) {
    return noStore(notFoundError());
  }

  const supabase = await createServerSupabaseClient();
  const [{ data, error }, recheck] = await Promise.all([
    supabase.rpc("get_sale_detail", {
      p_sale_number: parsedCode.data,
    }),
    authorizeMember(),
  ]);
  if (recheck.error) return noStore(recheck.error);
  if (recheck.session.userId !== authorization.session.userId) {
    return noStore(createErrorResponse("FORBIDDEN", "Not authorized.", 403));
  }

  if (error) {
    return logDatabaseFailure(
      noStore(createErrorResponse("DATABASE_ERROR", "The sale could not be loaded.", 500)),
      {
        error,
        method: request.method,
        route: "/api/sales/detail/[saleCode]",
        userId: authorization.session.userId,
      }
    );
  }
  // The RPC returns null for an unknown sale rather than raising.
  if (data === null) return noStore(notFoundError());

  const detail = saleDetailSchema.safeParse(data);
  if (!detail.success) {
    return logDatabaseFailure(
      noStore(createErrorResponse("DATABASE_ERROR", "The sale could not be loaded.", 500)),
      {
        error: { message: "get_sale_detail returned no usable body" },
        method: request.method,
        route: "/api/sales/detail/[saleCode]",
        userId: authorization.session.userId,
      }
    );
  }

  return noStore(createSuccessResponse(mapSaleDetail(detail.data)));
}
