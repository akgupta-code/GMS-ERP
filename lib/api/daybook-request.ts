import "server-only";
import type { NextResponse } from "next/server";
import { logDatabaseError } from "@/lib/api/log-database-error";
import { createErrorResponse } from "@/lib/api-utils";
import { signDaybookPhotoPaths } from "@/lib/daybook/storage";
import type { ApiResponse } from "@/types/api";

/** Every day book answer is per-account, so no shared cache may store it, refusals included. */
export function noStore<T extends Response>(response: T): T {
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

/** The query string as an object, for a strict Zod parse. Repeated keys keep their last value. */
export function searchParamsObject(request: Request): Record<string, string> {
  return Object.fromEntries(new URL(request.url).searchParams);
}

/**
 * Signed links for every photo one response names, in one storage call. A signing failure is
 * logged and answered as a server error, never as a row with a missing photo.
 */
export async function signResponsePhotos(
  paths: readonly string[],
  context: { method: string; route: string; userId: string }
): Promise<Map<string, string> | NextResponse<ApiResponse<never>>> {
  try {
    return await signDaybookPhotoPaths(paths);
  } catch (cause) {
    logDatabaseError({
      context: { phase: "sign photos" },
      error: { message: cause instanceof Error ? cause.message : "signing failed" },
      method: context.method,
      route: context.route,
      userId: context.userId,
    });
    return noStore(
      createErrorResponse("SERVER_ERROR", "Day book photos could not be loaded.", 500)
    );
  }
}
