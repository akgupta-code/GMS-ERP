export type ApiErrorCode =
  | "UNAUTHENTICATED"
  | "NOT_FOUND"
  | "DATABASE_ERROR"
  | "VALIDATION_ERROR"
  | "FORBIDDEN"
  | "CONFLICT"
  | "CHANGED_AFTER_VIEW"
  | "SERVER_ERROR";

export type ApiResponse<T> =
  | { success: true; data: T }
  | { success: false; code: ApiErrorCode; message: string };
