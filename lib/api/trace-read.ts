import "server-only";
import type { NextResponse } from "next/server";
import type { ZodType } from "zod";
import { logDatabaseError } from "@/lib/api/log-database-error";
import { createErrorResponse, createSuccessResponse } from "@/lib/api-utils";
import { authorizeMember } from "@/lib/auth/require-member";
import { hasSameOrigin } from "@/lib/auth/require-same-origin";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { traceGraphSchema } from "@/lib/validations/trace";
import type { TraceRecordMode } from "@/types/trace";

type TraceSupabase = Awaited<ReturnType<typeof createServerSupabaseClient>>;

export type TraceParse<P> =
  | { ok: true; value: P }
  | { ok: false; message: string; status?: 400 | 404 };

interface TraceReadInput<P, T> {
  databaseErrorMessage: string;
  /** A null read answers 404 when set; otherwise it is a database failure. */
  notFoundMessage?: string;
  parse: () => Promise<TraceParse<P>> | TraceParse<P>;
  read: (supabase: TraceSupabase, value: P) => PromiseLike<{ data: unknown; error: unknown }>;
  request: Request;
  route: string;
  schema: ZodType<T>;
  /** Maps the validated read to the success body; defaults to the read itself. */
  success?: (data: T) => unknown;
}

function isSameOriginRead(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (origin !== null) return origin === new URL(request.url).origin && hasSameOrigin(request);
  return request.headers.get("sec-fetch-site") === "same-origin";
}

/**
 * The shared trace route body: same-origin, the read started before the member check, account pin,
 * post-read recheck, graph/schema validation and the one error mapping every trace route uses.
 */
export async function readTrace<P, T>({
  request,
  route,
  databaseErrorMessage,
  parse,
  read,
  schema,
  notFoundMessage,
  success,
}: TraceReadInput<P, T>): Promise<NextResponse> {
  if (!isSameOriginRead(request)) {
    return createErrorResponse("FORBIDDEN", "Not authorized.", 403);
  }

  const parsed = await parse();
  const pending = parsed.ok
    ? (async () => {
        const supabase = await createServerSupabaseClient();
        return read(supabase, parsed.value);
      })()
    : null;
  pending?.catch(() => undefined);

  const authorization = await authorizeMember();
  if (authorization.error) return authorization.error;
  if (request.headers.get("X-Expected-User-Id") !== authorization.session.userId) {
    return createErrorResponse(
      "FORBIDDEN",
      "The active account changed. Reload and try again.",
      403
    );
  }

  if (!parsed.ok) {
    return createErrorResponse(
      parsed.status === 404 ? "NOT_FOUND" : "VALIDATION_ERROR",
      parsed.message,
      parsed.status ?? 400
    );
  }
  if (pending === null) {
    return createErrorResponse("DATABASE_ERROR", databaseErrorMessage, 500);
  }

  const [{ data, error }, recheck] = await Promise.all([pending, authorizeMember()]);
  if (recheck.error) return recheck.error;
  if (recheck.session.userId !== authorization.session.userId) {
    return createErrorResponse("FORBIDDEN", "Not authorized.", 403);
  }

  if (error) {
    logDatabaseError({
      error,
      method: request.method,
      route,
      userId: authorization.session.userId,
    });
    return createErrorResponse("DATABASE_ERROR", databaseErrorMessage, 500);
  }
  if (data === null) {
    if (notFoundMessage !== undefined) {
      return createErrorResponse("NOT_FOUND", notFoundMessage, 404);
    }
    logDatabaseError({
      error: { message: `${route} returned no data` },
      method: request.method,
      route,
      userId: authorization.session.userId,
    });
    return createErrorResponse("DATABASE_ERROR", databaseErrorMessage, 500);
  }

  const body = schema.safeParse(data);
  if (!body.success) {
    logDatabaseError({
      error: { message: `${route} returned no usable body` },
      method: request.method,
      route,
      userId: authorization.session.userId,
    });
    return createErrorResponse("DATABASE_ERROR", databaseErrorMessage, 500);
  }

  return createSuccessResponse(success ? success(body.data) : body.data);
}

export interface RecordTraceValue {
  code: string;
  kind: TraceRecordMode;
}

/**
 * One record's trace through `get_record_trace`. Every block, lot and stage route answers through
 * this one handler; `parse` returns the validated record or the route's own refusal, and each
 * route passes the messages its record uses.
 */
export function readRecordTrace({
  messages,
  parse,
  request,
  route,
}: {
  messages: { databaseError: string; notFound: string };
  parse: () => Promise<TraceParse<RecordTraceValue>> | TraceParse<RecordTraceValue>;
  request: Request;
  route: string;
}): Promise<NextResponse> {
  return readTrace({
    databaseErrorMessage: messages.databaseError,
    notFoundMessage: messages.notFound,
    parse,
    read: (supabase, value) =>
      supabase.rpc("get_record_trace", { p_code: value.code, p_kind: value.kind }),
    request,
    route,
    schema: traceGraphSchema,
  });
}
