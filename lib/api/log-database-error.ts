import "server-only";

export interface DatabaseErrorLogInput {
  context?: Record<string, unknown>;
  /** The failed Supabase call's error, or a descriptive value when no error was returned. */
  error: unknown;
  method: string;
  /** Route pattern, e.g. `"/api/lots/[lotId]"`. */
  route: string;
  userId?: string;
}

interface DatabaseErrorFields {
  code: string | null;
  details: string | null;
  hint: string | null;
  message: string;
}

const UNKNOWN_MESSAGE = "Unknown database error";

function text(value: unknown): string | null {
  return typeof value === "string" && value.length > 0 ? value : null;
}

/** Accepts a PostgrestError, a plain Error, a string or anything else the call site holds. */
function describe(error: unknown): DatabaseErrorFields {
  if (typeof error === "string") {
    return { code: null, details: null, hint: null, message: error };
  }
  if (error instanceof Error) {
    const { code, details, hint } = error as {
      code?: unknown;
      details?: unknown;
      hint?: unknown;
    };
    return {
      code: text(code),
      details: text(details),
      hint: text(hint),
      message: error.message || UNKNOWN_MESSAGE,
    };
  }
  if (error !== null && typeof error === "object") {
    const record = error as Record<string, unknown>;
    return {
      code: text(record.code),
      details: text(record.details),
      hint: text(record.hint),
      message: text(record.message) ?? UNKNOWN_MESSAGE,
    };
  }
  return {
    code: null,
    details: null,
    hint: null,
    message: error === undefined || error === null ? UNKNOWN_MESSAGE : String(error),
  };
}

/**
 * Writes one JSON line to stderr, which the Vercel runtime keeps with the deployment's logs.
 * Callers pass the Supabase error, the route pattern and the authorized user; request bodies,
 * headers, tokens and cookies must never be passed.
 */
export function logDatabaseError({
  route,
  method,
  error,
  userId,
  context,
}: DatabaseErrorLogInput): void {
  console.error(
    JSON.stringify({
      kind: "database_error",
      level: "error",
      method,
      route,
      ...describe(error),
      at: new Date().toISOString(),
      context: context ?? null,
      userId: userId ?? null,
    })
  );
}

/**
 * Logs a mapped database failure, then returns the same response. The error mappers answer 500
 * only for their unexpected-database branch, so this logs exactly the DATABASE_ERROR answers.
 */
export function logDatabaseFailure<T extends Response>(
  response: T,
  input: DatabaseErrorLogInput
): T {
  if (response.status === 500) {
    logDatabaseError(input);
  }
  return response;
}
