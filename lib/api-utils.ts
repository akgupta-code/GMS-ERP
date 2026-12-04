import { NextResponse } from "next/server";
import type { ApiErrorCode, ApiResponse } from "@/types/api";

/** Every API answer is per-account, so no shared cache may store it, refusals included. */
const NO_STORE_HEADERS = { "Cache-Control": "private, no-store" };

export function createErrorResponse(
  code: ApiErrorCode,
  message: string,
  status = 400
): NextResponse<ApiResponse<never>> {
  return NextResponse.json(
    { code, message, success: false },
    { headers: NO_STORE_HEADERS, status }
  );
}

export function createSuccessResponse<T>(data: T, status = 200): NextResponse<ApiResponse<T>> {
  return NextResponse.json({ data, success: true }, { headers: NO_STORE_HEADERS, status });
}

export class ApiError extends Error {
  readonly code: ApiErrorCode;
  readonly status?: number;

  constructor(message: string, code: ApiErrorCode, status?: number) {
    super(message);
    this.name = "ApiError";
    this.code = code;
    this.status = status;
  }
}

/** Client errors are deterministic; retry only server and network failures. */
export function isRetryableError(error: unknown): boolean {
  if (!(error instanceof ApiError) || error.status === undefined) {
    return true;
  }

  return error.status >= 500;
}

export type FetchOptions = RequestInit & { raw?: boolean };

export function fetchClient(url: string, options: RequestInit & { raw: true }): Promise<Response>;
export function fetchClient<T>(url: string, options?: RequestInit & { raw?: false }): Promise<T>;
export async function fetchClient<T>(url: string, options?: FetchOptions): Promise<T | Response> {
  const { raw = false, ...requestOptions } = options ?? {};
  const headers = new Headers(requestOptions.headers);

  if (!raw && requestOptions.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(url, { ...requestOptions, headers });

  if (!response.ok) {
    const errorBody: unknown = await response.json().catch(() => null);
    const body = isRecord(errorBody) ? errorBody : {};
    const message =
      typeof body.message === "string" ? body.message : "An unexpected error occurred";
    const code = isApiErrorCode(body.code) ? body.code : "SERVER_ERROR";
    throw new ApiError(message, code, response.status);
  }

  if (raw) {
    return response;
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const result: unknown = await response.json();
  if (!isRecord(result)) {
    throw new ApiError("Invalid API response", "SERVER_ERROR", response.status);
  }

  if (result.success === false) {
    const code = isApiErrorCode(result.code) ? result.code : "SERVER_ERROR";
    const message = typeof result.message === "string" ? result.message : "Request failed";
    throw new ApiError(message, code, response.status);
  }

  if (result.success !== true || !("data" in result)) {
    throw new ApiError("Invalid API response", "SERVER_ERROR", response.status);
  }

  return result.data as T;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isApiErrorCode(value: unknown): value is ApiErrorCode {
  return (
    value === "UNAUTHENTICATED" ||
    value === "NOT_FOUND" ||
    value === "DATABASE_ERROR" ||
    value === "VALIDATION_ERROR" ||
    value === "FORBIDDEN" ||
    value === "CONFLICT" ||
    value === "CHANGED_AFTER_VIEW" ||
    value === "SERVER_ERROR"
  );
}
