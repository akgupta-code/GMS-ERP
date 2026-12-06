import "server-only";
import type { NextResponse } from "next/server";
import { createErrorResponse } from "@/lib/api-utils";
import type { ApiResponse } from "@/types/api";

export type DaybookRpcAction =
  | "attentionCounts"
  | "clearHistory"
  | "create"
  | "delete"
  | "detail"
  | "done"
  | "feed"
  | "filterOptions"
  | "formContext"
  | "history"
  | "lookup"
  | "note"
  | "reopen"
  | "update"
  | "view";

const unavailableMessages: Record<DaybookRpcAction, string> = {
  attentionCounts: "Review counts could not be loaded.",
  clearHistory: "Done entries could not be cleared.",
  create: "The entry could not be saved.",
  delete: "The entry could not be deleted.",
  detail: "The entry could not be loaded.",
  done: "The entry could not be marked done.",
  feed: "Day book entries could not be loaded.",
  filterOptions: "Filters could not be loaded.",
  formContext: "Entry types could not be loaded.",
  history: "Day book history could not be loaded.",
  lookup: "The entry could not be found.",
  note: "The accounting note could not be saved.",
  reopen: "The entry could not be reopened.",
  update: "The entry could not be saved.",
  view: "The entry could not be opened.",
};

const fallbackMessages: Partial<Record<DaybookRpcAction, string>> = {
  create: "Check the entry details.",
  note: "Check the accounting note.",
  update: "Check the entry details.",
};

export function daybookNotFoundError(): NextResponse<ApiResponse<never>> {
  return createErrorResponse("NOT_FOUND", "This entry was removed.", 404);
}

/** The server error for a database failure, or a row missing its required fields. */
export function daybookUnavailableError(
  action: DaybookRpcAction
): NextResponse<ApiResponse<never>> {
  return createErrorResponse("DATABASE_ERROR", unavailableMessages[action], 500);
}

/**
 * SQLSTATE contract for the day book's database functions. `42501` not authorized,
 * `22023` validation (the database's own user-facing message), `PT409` a stale version or a reused
 * or deleted request id, `PT423` a done entry or a wrong state, `PT424` an entry changed after this
 * administrator's last view (its own code, so the screen can show the changes), `P0002` a missing
 * or done-and-hidden entry. Anything else is a server error.
 */
export function daybookRpcError(
  code: string,
  message: string | undefined,
  action: DaybookRpcAction
): NextResponse<ApiResponse<never>> {
  if (code === "42501") {
    return createErrorResponse("FORBIDDEN", "Not authorized.", 403);
  }
  if (code === "22023") {
    return createErrorResponse(
      "VALIDATION_ERROR",
      message || fallbackMessages[action] || "Check the request.",
      400
    );
  }
  if (code === "PT409" || code === "PT423") {
    return createErrorResponse("CONFLICT", message || unavailableMessages[action], 409);
  }
  if (code === "PT424") {
    return createErrorResponse(
      "CHANGED_AFTER_VIEW",
      message || "This entry changed after you last viewed it.",
      409
    );
  }
  if (code === "P0002") {
    return daybookNotFoundError();
  }
  return daybookUnavailableError(action);
}
