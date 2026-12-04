export function hasSameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  try {
    return new URL(origin).origin === new URL(request.url).origin;
  } catch {
    return false;
  }
}

/**
 * The origin rule for reads. A request that carries an `Origin` must match this origin; one without
 * it must be a same-origin browser fetch (`Sec-Fetch-Site`). Every GET guard uses it first.
 */
export function hasSameOriginRead(request: Request): boolean {
  if (request.headers.get("origin") !== null) return hasSameOrigin(request);
  return request.headers.get("sec-fetch-site") === "same-origin";
}
