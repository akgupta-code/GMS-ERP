import type { NextResponse } from "next/server";
import { createErrorResponse } from "@/lib/api-utils";
import type { ApiErrorCode, ApiResponse } from "@/types/api";

export type MasterRpcAction = "delete" | "save";

export interface MasterErrorSpec {
  /** Raised by `PT423` on delete. */
  deleteInUseMessage: string;
  duplicateMessage: string;
  /** Raised by `PT423` when an in-use record changes its identity fields. */
  identityMessage: string;
  /**
   * Fixed message for a SQLSTATE, replacing the default and any user-facing database
   * message. Used where a resource words a code differently from the shared contract.
   */
  messageOverrides?: Readonly<Partial<Record<string, string>>>;
  notFoundMessage: string;
  /** Used in the "changed elsewhere" message, e.g. "transport rate". */
  noun: string;
  /** Fallback for an unexpected database failure. */
  unavailableMessage: string;
  /** SQLSTATEs a resource reports as an unexpected failure instead of their default mapping. */
  unexpectedCodes?: readonly string[];
  /** Used for `22023` when the database supplies no message; defaults to `unavailableMessage`. */
  validationMessage?: string;
}

interface MasterErrorDetails {
  code: ApiErrorCode;
  message: string;
  status: number;
}

/**
 * SQLSTATE contract shared by the master resources:
 * `42501` unauthorized, `22023` validation (message is user-facing), `PT423` identity
 * locked or record in use, `PT409` stale optimistic version, `P0002` missing record,
 * `23505` duplicate identity, `23503` referenced record.
 */
export function masterRpcError(
  code: string,
  message: string | undefined,
  spec: MasterErrorSpec,
  action: MasterRpcAction
): NextResponse<ApiResponse<never>> {
  const details = masterErrorDetails(code, message, spec, action);
  return createErrorResponse(details.code, details.message, details.status);
}

function masterErrorDetails(
  code: string,
  message: string | undefined,
  spec: MasterErrorSpec,
  action: MasterRpcAction
): MasterErrorDetails {
  if (spec.unexpectedCodes?.includes(code)) {
    return { code: "DATABASE_ERROR", message: spec.unavailableMessage, status: 500 };
  }
  const details = defaultMasterError(code, message, spec, action);
  const override = spec.messageOverrides?.[code];
  return override === undefined ? details : { ...details, message: override };
}

function defaultMasterError(
  code: string,
  message: string | undefined,
  spec: MasterErrorSpec,
  action: MasterRpcAction
): MasterErrorDetails {
  if (code === "42501") {
    return { code: "FORBIDDEN", message: "Administrator access is required.", status: 403 };
  }
  if (code === "22023") {
    return {
      code: "VALIDATION_ERROR",
      message: message ?? spec.validationMessage ?? spec.unavailableMessage,
      status: 400,
    };
  }
  if (code === "PT423") {
    return {
      code: "CONFLICT",
      message: message || (action === "delete" ? spec.deleteInUseMessage : spec.identityMessage),
      status: 409,
    };
  }
  if (code === "PT409") {
    return {
      code: "CONFLICT",
      message: `This ${spec.noun} changed elsewhere. Reload it before ${action === "delete" ? "deleting" : "saving"}.`,
      status: 409,
    };
  }
  if (code === "P0002") {
    return { code: "NOT_FOUND", message: spec.notFoundMessage, status: 404 };
  }
  if (code === "23505") {
    return { code: "CONFLICT", message: spec.duplicateMessage, status: 409 };
  }
  if (code === "23503") {
    return {
      code: "CONFLICT",
      message: "A referenced record cannot be removed.",
      status: 409,
    };
  }
  return { code: "DATABASE_ERROR", message: spec.unavailableMessage, status: 500 };
}
