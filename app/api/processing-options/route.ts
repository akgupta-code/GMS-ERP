import type { ConsumableType } from "@/constants/consumables";
import { logDatabaseError } from "@/lib/api/log-database-error";
import { createErrorResponse, createSuccessResponse } from "@/lib/api-utils";
import { authorizeMember } from "@/lib/auth/require-member";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { ProcessingOptions } from "@/types/processing-options";

interface ProcessingOptionRow {
  entity_id: string | null;
  entity_name: string | null;
  entity_type: string | null;
  entity_unit: string | null;
  kind: string;
}

function noStore<T extends Response>(response: T): T {
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

/**
 * One pass over the member-readable option rows. A processing line contributes only a name;
 * a consumable contributes its type and work unit so an employee can fill the form. Neither
 * carries a rate.
 */
function collectOptions(rows: ProcessingOptionRow[]): ProcessingOptions {
  const options: ProcessingOptions = { consumables: [], processingLines: [] };
  for (const row of rows) {
    if (!(row.entity_id && row.entity_name)) {
      continue;
    }
    if (row.kind === "processing") {
      options.processingLines.push({ id: row.entity_id, name: row.entity_name });
    } else if (row.kind === "consumable" && row.entity_type && row.entity_unit) {
      options.consumables.push({
        id: row.entity_id,
        name: row.entity_name,
        type: row.entity_type as ConsumableType,
        unit: row.entity_unit,
      });
    }
  }
  return options;
}

/**
 * Member-readable processing lines and consumables for the shared processing form. The admin
 * master pages still read the full lists, which carry versions and rates.
 */
export async function GET(request: Request) {
  const authorization = await authorizeMember();
  if (authorization.error) return noStore(authorization.error);
  if (request.headers.get("X-Expected-User-Id") !== authorization.session.userId) {
    return noStore(
      createErrorResponse("FORBIDDEN", "The active account changed. Reload and try again.", 403)
    );
  }

  const supabase = await createServerSupabaseClient();
  const [{ data, error }, recheck] = await Promise.all([
    supabase.rpc("list_processing_options"),
    authorizeMember(),
  ]);
  if (recheck.error) return noStore(recheck.error);
  if (recheck.session.userId !== authorization.session.userId) {
    return noStore(createErrorResponse("FORBIDDEN", "Not authorized.", 403));
  }

  if (error) {
    logDatabaseError({
      error,
      method: request.method,
      route: "/api/processing-options",
      userId: authorization.session.userId,
    });
    return noStore(
      createErrorResponse("DATABASE_ERROR", "Processing options could not be loaded.", 500)
    );
  }

  const options = collectOptions((data ?? []) as ProcessingOptionRow[]);
  return noStore(createSuccessResponse(options));
}
