import { z } from "zod";
import { logDatabaseError, logDatabaseFailure } from "@/lib/api/log-database-error";
import { createErrorResponse, createSuccessResponse } from "@/lib/api-utils";
import { authorizeAdmin } from "@/lib/auth/require-admin";
import { hasSameOrigin } from "@/lib/auth/require-same-origin";
import { purchaseToPayload } from "@/lib/mappers/purchase";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { purchaseCreateSchema } from "@/lib/validations/purchase-input";

const MAX_BODY_BYTES = 1_048_576;

function noStore<T extends Response>(response: T): T {
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

function hasExpectedUser(request: Request, userId: string): boolean {
  return request.headers.get("X-Expected-User-Id") === userId;
}

async function readBody(request: Request): Promise<{ body: unknown; tooLarge: boolean }> {
  if (!request.body) return { body: null, tooLarge: false };
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    let finished = false;
    while (!finished) {
      // The stream must be consumed sequentially to enforce the limit on received bytes.
      // biome-ignore lint/performance/noAwaitInLoops: Each read depends on the previous chunk.
      const { done, value } = await reader.read();
      if (done) {
        finished = true;
        continue;
      }
      size += value.byteLength;
      if (size > MAX_BODY_BYTES) {
        await reader.cancel().catch(() => undefined);
        return { body: null, tooLarge: true };
      }
      chunks.push(value);
    }
    const bytes = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.byteLength;
    }
    return {
      body: JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes)),
      tooLarge: false,
    };
  } catch {
    return { body: null, tooLarge: false };
  } finally {
    reader.releaseLock();
  }
}

export async function POST(request: Request) {
  if (!hasSameOrigin(request) || request.headers.get("origin") !== new URL(request.url).origin) {
    return noStore(createErrorResponse("FORBIDDEN", "Not authorized.", 403));
  }
  const authorization = await authorizeAdmin();
  if (authorization.error) return noStore(authorization.error);
  if (!hasExpectedUser(request, authorization.session.userId)) {
    return noStore(
      createErrorResponse("FORBIDDEN", "The active account changed. Reload and try again.", 403)
    );
  }

  const { body, tooLarge } = await readBody(request);
  if (tooLarge)
    return noStore(createErrorResponse("VALIDATION_ERROR", "Purchase request is too large.", 413));
  const parsed = purchaseCreateSchema.safeParse(body);
  if (!parsed.success)
    return noStore(
      createErrorResponse(
        "VALIDATION_ERROR",
        parsed.error.issues[0]?.message ?? "Invalid purchase."
      )
    );

  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.rpc("create_purchase", {
    p_payload: purchaseToPayload(parsed.data),
    p_request_id: parsed.data.requestId,
  });
  if (error) {
    return logDatabaseFailure(noStore(mapCreateError(error.code, error.message)), {
      error,
      method: request.method,
      route: "/api/purchases",
      userId: authorization.session.userId,
    });
  }
  const result = data?.[0];
  if (
    !(
      result &&
      z.uuid().safeParse(result.purchase_id).success &&
      Number.isSafeInteger(result.purchase_number) &&
      Number.isSafeInteger(result.version)
    )
  ) {
    logDatabaseError({
      error: { message: "create_purchase returned no usable row" },
      method: request.method,
      route: "/api/purchases",
      userId: authorization.session.userId,
    });
    return noStore(createErrorResponse("DATABASE_ERROR", "Purchase could not be saved.", 500));
  }
  return noStore(
    createSuccessResponse(
      {
        purchaseId: result.purchase_id,
        purchaseNumber: result.purchase_number,
        version: result.version,
      },
      200
    )
  );
}

function mapCreateError(code: string, message: string | undefined) {
  if (code === "42501")
    return createErrorResponse("FORBIDDEN", "Not authorized to create this purchase.", 403);
  if (code === "PT409" || code === "23505")
    return createErrorResponse(
      "CONFLICT",
      "Purchase conflicts with an existing request or allocated number. A purchase may already exist; check before submitting a new request.",
      409
    );
  if (
    code === "22023" ||
    code === "22003" ||
    code === "22007" ||
    code === "22008" ||
    code === "22P05" ||
    code === "23514" ||
    code === "23503"
  ) {
    return createErrorResponse("VALIDATION_ERROR", message || "Invalid purchase data.");
  }
  return createErrorResponse("DATABASE_ERROR", "Purchase could not be saved.", 500);
}
