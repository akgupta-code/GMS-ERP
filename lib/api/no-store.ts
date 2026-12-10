import "server-only";

/** Marks an API answer as per-account, so no shared cache stores it, refusals included. */
export function noStore<T extends Response>(response: T): T {
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}
