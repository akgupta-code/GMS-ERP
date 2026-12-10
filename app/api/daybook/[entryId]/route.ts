import {
  daybookNotFoundError,
  daybookRpcError,
  daybookUnavailableError,
} from "@/lib/api/daybook-errors";
import { searchParamsObject, signResponsePhotos } from "@/lib/api/daybook-request";
import { logDatabaseFailure } from "@/lib/api/log-database-error";
import {
  authorizeMemberRead,
  authorizeMemberWrite,
  confirmMemberRead,
} from "@/lib/api/master-request";
import { noStore } from "@/lib/api/no-store";
import { readBody } from "@/lib/api/read-body";
import { createErrorResponse, createSuccessResponse } from "@/lib/api-utils";
import { hasSameOriginRead } from "@/lib/auth/require-same-origin";
import {
  type DaybookDetailJson,
  type DaybookUpdatedRow,
  daybookDetailPaths,
  toDaybookEntryDetail,
  toDaybookUpdated,
} from "@/lib/mappers/daybook";
import { entryAuthorAvatarUrls } from "@/lib/profiles/author-avatars";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import {
  daybookEntryIdSchema,
  daybookUpdateSchema,
  daybookVersionQuerySchema,
} from "@/lib/validations/daybook";

interface DaybookEntryRouteContext {
  params: Promise<{ entryId: string }>;
}

const ROUTE = "/api/daybook/[entryId]";
const MAX_BODY_BYTES = 65_536;

/**
 * One entry in full: the photos, the previous version and, for an administrator, the accounting
 * note and the content they last viewed. An employee reads pending entries only; anything else is
 * "removed".
 */
export async function GET(request: Request, { params }: DaybookEntryRouteContext) {
  if (!hasSameOriginRead(request)) {
    return noStore(createErrorResponse("FORBIDDEN", "Not authorized.", 403));
  }
  const authorization = await authorizeMemberRead(request);
  if (authorization.error) return noStore(authorization.error);

  const { entryId } = await params;
  if (!daybookEntryIdSchema.safeParse(entryId).success) return noStore(daybookNotFoundError());

  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.rpc("get_daybook_entry", { p_entry_id: entryId });
  if (error) {
    return logDatabaseFailure(noStore(daybookRpcError(error.code, error.message, "detail")), {
      error,
      method: request.method,
      route: ROUTE,
      userId: authorization.session.userId,
    });
  }
  if (data === null || typeof data !== "object") return noStore(daybookNotFoundError());

  const json = data as DaybookDetailJson;
  const urls = await signResponsePhotos(daybookDetailPaths(json), {
    method: request.method,
    route: ROUTE,
    userId: authorization.session.userId,
  });
  if (urls instanceof Response) return urls;

  const avatars = await entryAuthorAvatarUrls(supabase, [json.id], {
    method: request.method,
    route: ROUTE,
    userId: authorization.session.userId,
  });
  const detail = toDaybookEntryDetail(json, urls, avatars);
  if (detail === null) {
    return logDatabaseFailure(noStore(daybookUnavailableError("detail")), {
      error: { message: "get_daybook_entry returned no usable entry" },
      method: request.method,
      route: ROUTE,
      userId: authorization.session.userId,
    });
  }

  const refusal = await confirmMemberRead(authorization.session.userId);
  if (refusal) return noStore(refusal);

  return noStore(createSuccessResponse(detail));
}

/**
 * Edits a pending entry: the author only, and only while it is pending. A content change keeps the
 * previous content. It never sends a notification.
 */
export async function PATCH(request: Request, { params }: DaybookEntryRouteContext) {
  const authorization = await authorizeMemberWrite(request);
  if (authorization.error) return noStore(authorization.error);

  const { entryId } = await params;
  if (!daybookEntryIdSchema.safeParse(entryId).success) return noStore(daybookNotFoundError());

  const { body, tooLarge } = await readBody(request, MAX_BODY_BYTES);
  if (tooLarge)
    return noStore(createErrorResponse("VALIDATION_ERROR", "Entry request is too large.", 413));
  const parsed = daybookUpdateSchema.safeParse(body);
  if (!parsed.success)
    return noStore(
      createErrorResponse("VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid entry.")
    );

  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.rpc("update_daybook_entry", {
    p_description: parsed.data.description,
    p_entry_id: entryId,
    p_expected_version: parsed.data.version,
    p_particulars: parsed.data.particulars,
    p_photo_paths: parsed.data.photoPaths,
    p_type_key: parsed.data.typeKey,
  });
  if (error) {
    return logDatabaseFailure(noStore(daybookRpcError(error.code, error.message, "update")), {
      error,
      method: request.method,
      route: ROUTE,
      userId: authorization.session.userId,
    });
  }

  const row = (data as DaybookUpdatedRow[] | null)?.[0];
  if (!row) {
    return logDatabaseFailure(noStore(daybookUnavailableError("update")), {
      error: { message: "update_daybook_entry returned no usable row" },
      method: request.method,
      route: ROUTE,
      userId: authorization.session.userId,
    });
  }
  return noStore(createSuccessResponse(toDaybookUpdated(row)));
}

/**
 * Deletes an entry with its photos and revisions. A pending entry: only its author may delete it. A done
 * entry: any administrator may delete it, and an employee may not. The expected version is sent as `?version=N`.
 */
export async function DELETE(request: Request, { params }: DaybookEntryRouteContext) {
  const authorization = await authorizeMemberWrite(request);
  if (authorization.error) return noStore(authorization.error);

  const { entryId } = await params;
  if (!daybookEntryIdSchema.safeParse(entryId).success) return noStore(daybookNotFoundError());

  const parsed = daybookVersionQuerySchema.safeParse(searchParamsObject(request));
  if (!parsed.success)
    return noStore(
      createErrorResponse("VALIDATION_ERROR", "An expected entry version is required.")
    );

  const supabase = await createServerSupabaseClient();
  const { error } = await supabase.rpc("delete_daybook_entry", {
    p_entry_id: entryId,
    p_expected_version: parsed.data.version,
  });
  if (error) {
    return logDatabaseFailure(noStore(daybookRpcError(error.code, error.message, "delete")), {
      error,
      method: request.method,
      route: ROUTE,
      userId: authorization.session.userId,
    });
  }
  return noStore(createSuccessResponse(null));
}
