import { logDatabaseError } from "@/lib/api/log-database-error";
import { createErrorResponse, createSuccessResponse } from "@/lib/api-utils";
import { authorizeMember } from "@/lib/auth/require-member";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { MemberMasterOptions } from "@/types/master-options";

interface MasterOptionRow {
  carrier_id: string | null;
  colours: string[] | null;
  entity_id: string | null;
  entity_name: string | null;
  kind: string;
  quarry_id: string | null;
}

function noStore<T extends Response>(response: T): T {
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

const entityKinds = {
  carrier: "carriers",
  dressing: "dressingMachines",
  quarry: "quarries",
  sawing: "sawingMachines",
} as const;

/**
 * One pass over the member-readable option rows. Transport rows contribute a carrier and
 * quarry pair; every other row contributes a named identity, never a rate.
 */
function collectOptions(rows: MasterOptionRow[]): MemberMasterOptions {
  const options: MemberMasterOptions = {
    carriers: [],
    dressingMachines: [],
    quarries: [],
    sawingMachines: [],
    transportPairs: [],
  };
  for (const row of rows) {
    if (row.kind === "transport") {
      if (row.carrier_id && row.quarry_id) {
        options.transportPairs.push({ carrierId: row.carrier_id, quarryId: row.quarry_id });
      }
      continue;
    }
    if (!(row.entity_id && row.entity_name)) {
      continue;
    }
    const list = entityKinds[row.kind as keyof typeof entityKinds];
    if (list) {
      const entity: MemberMasterOptions["quarries"][number] = {
        id: row.entity_id,
        name: row.entity_name,
      };
      if (row.kind === "quarry" && row.colours) {
        entity.colours = row.colours;
      }
      options[list].push(entity);
    }
  }
  return options;
}

/**
 * Member-readable master options for the shared factory forms. The approved receiving form
 * lets employees pick a quarry and carrier and needs to know whether a delivery charge
 * exists, but the charge itself and the master pages stay admin-only.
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
    supabase.rpc("list_master_options"),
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
      route: "/api/master-options",
      userId: authorization.session.userId,
    });
    return noStore(createErrorResponse("DATABASE_ERROR", "Master data could not be loaded.", 500));
  }
  const options = collectOptions((data ?? []) as MasterOptionRow[]);

  const response = createSuccessResponse(options);
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}
