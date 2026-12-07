import { z } from "zod";
import { logDatabaseError } from "@/lib/api/log-database-error";
import { createErrorResponse, createSuccessResponse } from "@/lib/api-utils";
import { authorizeMember } from "@/lib/auth/require-member";
import { hasSameOrigin } from "@/lib/auth/require-same-origin";
import {
  type FormContextResponse,
  formContextSchema,
  mapFactoryFormContext,
} from "@/lib/mappers/factory-form-context";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { FactoryFormContextInput } from "@/types/factory-form-context";

const blockCodeSchema = z.string().regex(/^[A-Z0-9]{2,8}-\d{1,16}(?:-\d{2})?$/);
const receiptCodeSchema = z.string().regex(/^RCV-\d{1,16}$/);
const MAX_SELECTED_BLOCKS = 500;

const contextSchema = formContextSchema.extend({
  statuses: z.record(z.string(), z.string()),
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

  const params = new URL(request.url).searchParams;
  const selected = params.getAll("selected");
  const receipt = params.get("receipt");
  if (
    [...params.keys()].some((key) => key !== "selected" && key !== "receipt") ||
    selected.length > MAX_SELECTED_BLOCKS ||
    !selected.every((code) => blockCodeSchema.safeParse(code).success) ||
    (receipt !== null && !receiptCodeSchema.safeParse(receipt).success)
  ) {
    return noStore(createErrorResponse("VALIDATION_ERROR", "Invalid receiving form parameters."));
  }

  const supabase = await createServerSupabaseClient();
  const [{ data, error }, recheck] = await Promise.all([
    supabase.rpc("get_receiving_form_context", {
      p_receipt_code: receipt,
      p_selected: selected,
    }),
    authorizeMember(),
  ]);
  if (recheck.error) return noStore(recheck.error);
  if (recheck.session.userId !== authorization.session.userId) {
    return noStore(createErrorResponse("FORBIDDEN", "Not authorized.", 403));
  }

  if (error || data === null) {
    logDatabaseError({
      error: error ?? { message: "get_receiving_form_context returned no data" },
      method: request.method,
      route: "/api/receipts/form-context",
      userId: authorization.session.userId,
    });
    return noStore(
      createErrorResponse("DATABASE_ERROR", "The receiving form could not be loaded.", 500)
    );
  }

  const parsed = contextSchema.safeParse(data);
  if (!parsed.success) {
    logDatabaseError({
      error: { message: "get_receiving_form_context returned no usable body" },
      method: request.method,
      route: "/api/receipts/form-context",
      userId: authorization.session.userId,
    });
    return noStore(
      createErrorResponse("DATABASE_ERROR", "The receiving form could not be loaded.", 500)
    );
  }

  const { statuses, ...rows } = parsed.data;
  const context = mapFactoryFormContext(rows as FormContextResponse);
  // A block with no receipt already maps to `Marked`; the read's statuses carry the derived state
  // of the receipt's own selected blocks, which the rows alone cannot show.
  const records = context.records ?? {};
  const blocks = (records.blocks ?? []).map((block) => {
    const status = statuses[block.id];
    return status === undefined ? block : { ...block, status: status as typeof block.status };
  });
  // The receipt being edited: a fetched receipt with a draft is writable and the write addresses
  // its uuid and version. The section rule (`canEditSection`) stays on the client.
  const line = parsed.data.receiving?.[0];
  return noStore(
    createSuccessResponse<FactoryFormContextInput>({
      ...context,
      ...(line === undefined
        ? {}
        : {
            edit: {
              canEdit: true,
              reference: `RCV-${line.receipt_number}`,
              target: { expectedVersion: line.version, recordId: line.receipt_id },
            },
          }),
      records: { ...records, blocks },
    })
  );
}
