import { z } from "zod";
import { logDatabaseError, logDatabaseFailure } from "@/lib/api/log-database-error";
import { type MasterErrorSpec, masterRpcError } from "@/lib/api/master-errors";
import { authorizeMasterWrite } from "@/lib/api/master-request";
import { processingRpcError } from "@/lib/api/processing-errors";
import { createErrorResponse, createSuccessResponse } from "@/lib/api-utils";
import { authorizeMember } from "@/lib/auth/require-member";
import { hasSameOrigin } from "@/lib/auth/require-same-origin";
import { processingCode, processingToPayload } from "@/lib/mappers/processing";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { processingUpdateSchema } from "@/lib/validations/processing-input";
import { versionSchema } from "@/lib/validations/version";

interface ProcessingRouteContext {
  params: Promise<{ processingId: string }>;
}

const MAX_BODY_BYTES = 1_048_576;

function noStore<T extends Response>(response: T): T {
  response.headers.set("Cache-Control", "private, no-store");
  return response;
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

export async function PATCH(request: Request, { params }: ProcessingRouteContext) {
  if (!hasSameOrigin(request) || request.headers.get("origin") !== new URL(request.url).origin) {
    return noStore(createErrorResponse("FORBIDDEN", "Not authorized.", 403));
  }
  // Any active member may edit a processing job.
  const authorization = await authorizeMember();
  if (authorization.error) return noStore(authorization.error);
  if (request.headers.get("X-Expected-User-Id") !== authorization.session.userId) {
    return noStore(
      createErrorResponse("FORBIDDEN", "The active account changed. Reload and try again.", 403)
    );
  }

  const { processingId } = await params;
  if (!z.uuid().safeParse(processingId).success) {
    return noStore(createErrorResponse("NOT_FOUND", "Processing job not found.", 404));
  }

  const { body, tooLarge } = await readBody(request);
  if (tooLarge)
    return noStore(
      createErrorResponse("VALIDATION_ERROR", "Processing request is too large.", 413)
    );
  const parsed = processingUpdateSchema.safeParse(body);
  if (!parsed.success)
    return noStore(
      createErrorResponse(
        "VALIDATION_ERROR",
        parsed.error.issues[0]?.message ?? "Invalid processing job."
      )
    );

  const supabase = await createServerSupabaseClient();

  const { data, error } = await supabase.rpc("update_processing", {
    p_expected_version: parsed.data.expectedVersion,
    p_payload: processingToPayload(parsed.data),
    p_processing_id: processingId,
  });
  if (error) {
    return logDatabaseFailure(noStore(processingRpcError(error.code, error.message, "update")), {
      error,
      method: request.method,
      route: "/api/processing/[processingId]",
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
      error: { message: "update_processing returned no usable row" },
      method: request.method,
      route: "/api/processing/[processingId]",
      userId: authorization.session.userId,
    });
    return noStore(
      createErrorResponse("DATABASE_ERROR", "Processing job could not be saved.", 500)
    );
  }
  return noStore(
    createSuccessResponse({
      processingCode: processingCode(result.processing_number),
      processingId: result.processing_id,
      processingNumber: result.processing_number,
      version: result.version,
    })
  );
}

const deleteErrorSpec: MasterErrorSpec = {
  deleteInUseMessage:
    "This processing entry is used by later factory records and cannot be deleted.",
  duplicateMessage: "A processing entry with this reference already exists.",
  identityMessage: "This processing entry is in use and cannot be changed.",
  notFoundMessage: "Processing entry not found.",
  noun: "processing entry",
  unavailableMessage: "Processing entry could not be deleted.",
};

/** Administrator only; `delete_processing` runs the same guard and leaf test as the table's flag. */
export async function DELETE(request: Request, { params }: ProcessingRouteContext) {
  const authorization = await authorizeMasterWrite(request);
  if (authorization.error) return noStore(authorization.error);

  const { processingId } = await params;
  if (!z.uuid().safeParse(processingId).success) {
    return noStore(createErrorResponse("NOT_FOUND", "Processing entry not found.", 404));
  }

  const search = new URL(request.url).searchParams;
  const versions = search.getAll("version");
  if ([...search.keys()].some((key) => key !== "version") || versions.length !== 1) {
    return noStore(
      createErrorResponse("VALIDATION_ERROR", "An expected processing entry version is required.")
    );
  }
  const version = versionSchema.safeParse(versions[0]);
  if (!version.success) {
    return noStore(
      createErrorResponse("VALIDATION_ERROR", "An expected processing entry version is required.")
    );
  }

  const supabase = await createServerSupabaseClient();
  const { error: deleteError } = await supabase.rpc("delete_processing", {
    p_expected_version: version.data,
    p_processing_id: processingId,
  });
  if (deleteError) {
    return logDatabaseFailure(
      noStore(masterRpcError(deleteError.code, deleteError.message, deleteErrorSpec, "delete")),
      {
        error: deleteError,
        method: request.method,
        route: "/api/processing/[processingId]",
        userId: authorization.session.userId,
      }
    );
  }

  return noStore(createSuccessResponse(null));
}
