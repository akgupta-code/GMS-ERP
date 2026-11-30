import { z } from "zod";
import { logDatabaseError } from "@/lib/api/log-database-error";
import { createErrorResponse, createSuccessResponse } from "@/lib/api-utils";
import { authorizeMember } from "@/lib/auth/require-member";
import { hasSameOrigin } from "@/lib/auth/require-same-origin";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const DATE_VALUE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

const quarryRowSchema = z.object({
  awaiting: z.number().int().nonnegative(),
  purchase_cost: z.string().nullable(),
  purchased: z.number().int().nonnegative(),
  quarry: z.string(),
  received: z.number().int().nonnegative(),
  transport_cost: z.string().nullable(),
  trips: z.number().int().nonnegative(),
});

const carrierRowSchema = z.object({
  amount: z.string(),
  name: z.string(),
  trips: z.number().int().nonnegative(),
});

const stockRowSchema = z.object({
  dressed: z.number().int().nonnegative(),
  dressed_volume: z.string(),
  quarry: z.string(),
  undressed: z.number().int().nonnegative(),
  undressed_volume: z.string(),
  unmeasured: z.number().int().nonnegative(),
});

const overviewSchema = z.object({
  activity: z.object({
    purchase_cost: z.string().nullable(),
    purchased: z.number().int().nonnegative(),
    quarries: z.array(quarryRowSchema),
    received: z.number().int().nonnegative(),
    transport_cost: z.string().nullable(),
    trips: z.number().int().nonnegative(),
  }),
  carriers: z.array(carrierRowSchema).nullable(),
  gantry_available: z.string(),
  stock: z.array(stockRowSchema),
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

/** `undefined` is an invalid date; `null` is an absent one. */
function parseDate(text: string | null): string | null | undefined {
  if (text === null) {
    return null;
  }
  return DATE_VALUE_PATTERN.test(text) && z.iso.date().safeParse(text).success ? text : undefined;
}

/** Only `from` and `to`, each at most once, as calendar dates; nothing else reaches the RPC. */
function parseRange(params: URLSearchParams): { from: string | null; to: string | null } | null {
  for (const key of params.keys()) {
    if ((key !== "from" && key !== "to") || params.getAll(key).length > 1) {
      return null;
    }
  }
  const from = parseDate(params.get("from"));
  const to = parseDate(params.get("to"));
  if (from === undefined || to === undefined) {
    return null;
  }
  if (from !== null && to !== null && from > to) {
    return null;
  }
  return { from, to };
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

  const range = parseRange(new URL(request.url).searchParams);
  if (range === null) {
    return noStore(createErrorResponse("VALIDATION_ERROR", "Invalid block overview parameters."));
  }

  const supabase = await createServerSupabaseClient();
  const [{ data, error }, recheck] = await Promise.all([
    supabase.rpc("get_blocks_overview", {
      p_from: range.from,
      p_to: range.to,
    }),
    authorizeMember(),
  ]);
  if (recheck.error) return noStore(recheck.error);
  if (recheck.session.userId !== authorization.session.userId) {
    return noStore(createErrorResponse("FORBIDDEN", "Not authorized.", 403));
  }

  if (error || data === null) {
    logDatabaseError({
      error: error ?? { message: "get_blocks_overview returned no data" },
      method: request.method,
      route: "/api/blocks/overview",
      userId: authorization.session.userId,
    });
    return noStore(
      createErrorResponse("DATABASE_ERROR", "The block overview could not be loaded.", 500)
    );
  }

  const overview = overviewSchema.safeParse(data);
  if (!overview.success) {
    logDatabaseError({
      error: { message: "get_blocks_overview returned no usable body" },
      method: request.method,
      route: "/api/blocks/overview",
      userId: authorization.session.userId,
    });
    return noStore(
      createErrorResponse("DATABASE_ERROR", "The block overview could not be loaded.", 500)
    );
  }
  const body = overview.data;
  return noStore(
    createSuccessResponse({
      activity: {
        purchaseCost: body.activity.purchase_cost,
        purchased: body.activity.purchased,
        quarries: body.activity.quarries.map((row) => ({
          awaiting: row.awaiting,
          purchaseCost: row.purchase_cost,
          purchased: row.purchased,
          quarry: row.quarry,
          received: row.received,
          transportCost: row.transport_cost,
          trips: row.trips,
        })),
        received: body.activity.received,
        transportCost: body.activity.transport_cost,
        trips: body.activity.trips,
      },
      carriers:
        body.carriers === null
          ? null
          : body.carriers.map((row) => ({
              amount: row.amount,
              name: row.name,
              trips: row.trips,
            })),
      gantryAvailable: body.gantry_available,
      stock: body.stock.map((row) => ({
        dressed: row.dressed,
        dressedVolume: row.dressed_volume,
        quarry: row.quarry,
        undressed: row.undressed,
        undressedVolume: row.undressed_volume,
        unmeasured: row.unmeasured,
      })),
    })
  );
}
