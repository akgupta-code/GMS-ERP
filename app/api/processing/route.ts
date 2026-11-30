import { z } from "zod";
import { logDatabaseError, logDatabaseFailure } from "@/lib/api/log-database-error";
import { processingRpcError } from "@/lib/api/processing-errors";
import { createErrorResponse, createSuccessResponse } from "@/lib/api-utils";
import { authorizeMember } from "@/lib/auth/require-member";
import { hasSameOrigin } from "@/lib/auth/require-same-origin";
import { processingCode, processingToPayload } from "@/lib/mappers/processing";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { processingCreateSchema } from "@/lib/validations/processing-input";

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
  // Employees may log processing, so this is a member write; the
  // membership check still enforces the account's MFA requirement.
  const authorization = await authorizeMember();
  if (authorization.error) return noStore(authorization.error);
  if (!hasExpectedUser(request, authorization.session.userId)) {
    return noStore(
      createErrorResponse("FORBIDDEN", "The active account changed. Reload and try again.", 403)
    );
  }

  const { body, tooLarge } = await readBody(request);
  if (tooLarge)
    return noStore(
      createErrorResponse("VALIDATION_ERROR", "Processing request is too large.", 413)
    );
  const parsed = processingCreateSchema.safeParse(body);
  if (!parsed.success)
    return noStore(
      createErrorResponse(
        "VALIDATION_ERROR",
        parsed.error.issues[0]?.message ?? "Invalid processing job."
      )
    );

  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.rpc("create_processing", {
    p_payload: processingToPayload(parsed.data),
    p_request_id: parsed.data.requestId,
  });
  if (error) {
    return logDatabaseFailure(noStore(processingRpcError(error.code, error.message, "create")), {
      error,
      method: request.method,
      route: "/api/processing",
      userId: authorization.session.userId,
    });
  }
  const result = data?.[0];
  if (
    !(
      result &&
      z.uuid().safeParse(result.processing_id).success &&
      Number.isSafeInteger(result.processing_number) &&
      Number.isSafeInteger(result.version)
    )
  ) {
    logDatabaseError({
      error: { message: "create_processing returned no usable row" },
      method: request.method,
      route: "/api/processing",
      userId: authorization.session.userId,
    });
    return noStore(
      createErrorResponse("DATABASE_ERROR", "Processing job could not be saved.", 500)
    );
  }
  return noStore(
    createSuccessResponse(
      {
        processingCode: processingCode(result.processing_number),
        processingId: result.processing_id,
        processingNumber: result.processing_number,
        version: result.version,
      },
      200
    )
  );
}
