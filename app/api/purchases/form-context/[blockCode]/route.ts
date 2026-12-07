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

const contextSchema = formContextSchema.extend({ status: z.string() });

interface BlockFormRouteContext {
  params: Promise<{ blockCode: string }>;
}

function noStore<T extends Response>(response: T): T {
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

function isSameOriginRead(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (origin !== null) return origin === new URL(request.url).origin && hasSameOrigin(request);
  return request.headers.get("sec-fetch-site") === "same-origin";
}

export async function GET(request: Request, { params }: BlockFormRouteContext) {
  if (!isSameOriginRead(request))
    return noStore(createErrorResponse("FORBIDDEN", "Not authorized.", 403));
  const authorization = await authorizeMember();
  if (authorization.error) return noStore(authorization.error);
  if (request.headers.get("X-Expected-User-Id") !== authorization.session.userId) {
    return noStore(
      createErrorResponse("FORBIDDEN", "The active account changed. Reload and try again.", 403)
    );
  }

  const search = new URL(request.url).searchParams;
  const { blockCode } = await params;
  if ([...search.keys()].length > 0 || !blockCodeSchema.safeParse(blockCode).success) {
    return noStore(createErrorResponse("NOT_FOUND", "Block not found.", 404));
  }

  const supabase = await createServerSupabaseClient();
  const [{ data, error }, recheck] = await Promise.all([
    supabase.rpc("get_block_form_context", {
      p_block_code: blockCode,
    }),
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
      route: "/api/purchases/form-context/[blockCode]",
      userId: authorization.session.userId,
    });
    return noStore(
      createErrorResponse("DATABASE_ERROR", "The block form could not be loaded.", 500)
    );
  }
  // The RPC returns null for an unknown block rather than raising.
  if (data === null) return noStore(createErrorResponse("NOT_FOUND", "Block not found.", 404));

  const parsed = contextSchema.safeParse(data);
  if (!parsed.success) {
    logDatabaseError({
      error: { message: "get_block_form_context returned no usable body" },
      method: request.method,
      route: "/api/purchases/form-context/[blockCode]",
      userId: authorization.session.userId,
    });
    return noStore(
      createErrorResponse("DATABASE_ERROR", "The block form could not be loaded.", 500)
    );
  }

  const { status, ...rows } = parsed.data;
  const context = mapFactoryFormContext(rows as FormContextResponse);
  // The read derives the block's status over the whole history; the mapper only sees the rows
  // this form carried, so its own derivation stops at `Received`.
  const records = context.records ?? {};
  const blocks = (records.blocks ?? []).map((block) =>
    block.id === blockCode ? { ...block, status: status as typeof block.status } : block
  );
  // The edit row the workspace wears as its edit source: a fetched block with a draft is writable
  // (`canEditFactoryRecord`), and the write addresses the purchase's uuid and version. The section
  // rule (`canEditSection`) stays on the client.
  const editBlock = parsed.data.blocks?.[0];
  return noStore(
    createSuccessResponse<FactoryFormContextInput>({
      ...context,
      ...(editBlock === undefined
        ? {}
        : {
            edit: {
              canEdit: true,
              reference: editBlock.block_code,
              target: { expectedVersion: editBlock.version, recordId: editBlock.purchase_id },
            },
          }),
      records: { ...records, blocks },
    })
  );
}
