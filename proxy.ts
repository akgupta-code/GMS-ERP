import { createServerClient } from "@supabase/ssr";
import { type NextRequest, NextResponse } from "next/server";
import { env } from "@/env";
import {
  adminPageRedirect,
  type SessionStateRow,
  type WorkspaceSessionState,
  workspaceRedirect,
  workspaceStateFromClaims,
  workspaceStateFromSessionRow,
} from "@/lib/auth/workspace-gate";

/**
 * Paths the gate leaves alone: screens that are public or run their own session check (`/`,
 * `/settings`), the auth callbacks, the API (every route calls `requireMembership()`), and the PWA
 * manifest. The matcher already excludes static assets, `favicon.ico` and the service worker.
 */
const UNGATED_PATHS = [
  "/",
  "/login",
  "/reset-password",
  "/invite",
  "/bootstrap-admin",
  "/auth",
  "/settings",
  "/api",
  "/manifest.webmanifest",
] as const;

/** True for an allow-listed path and everything below it. */
function isUngated(pathname: string): boolean {
  return UNGATED_PATHS.some(
    (path) => pathname === path || (path !== "/" && pathname.startsWith(`${path}/`))
  );
}

/**
 * A redirect that carries what `setAll` refreshed onto the pass-through response: the auth cookies,
 * and the `Cache-Control`/`Expires`/`Pragma` headers that keep a response setting those cookies out
 * of any cache.
 */
function redirectTo(
  destination: string,
  request: NextRequest,
  response: NextResponse,
  authHeaders: Record<string, string>
): NextResponse {
  const redirect = NextResponse.redirect(new URL(destination, request.url));
  for (const cookie of response.cookies.getAll()) {
    redirect.cookies.set(cookie);
  }
  for (const [key, value] of Object.entries(authHeaders)) redirect.headers.set(key, value);
  return redirect;
}

/**
 * The optimistic workspace gate. Refresh the auth cookies as before, then decide from the verified
 * token claims alone: no cookie, no database call. Until the access-token hook is enabled the
 * claims carry no `app_role`, so the database's own session rule answers instead, exactly like
 * `getMembershipSession()` did. The layout is a static page; every API route still re-checks
 * through `requireMembership()` and Supabase RLS.
 */
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  // Supabase sends its no-cache headers only with the first cookie write of a request, so they are
  // kept here rather than read back off `response`, whose own headers also carry Next's internals.
  let authHeaders: Record<string, string> = {};
  const supabase = createServerClient(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers) {
          for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
          response = NextResponse.next({ request });
          for (const { name, value, options } of cookiesToSet) {
            response.cookies.set(name, value, options);
          }
          for (const [key, value] of Object.entries(headers)) response.headers.set(key, value);
          authHeaders = { ...authHeaders, ...headers };
        },
      },
    }
  );

  // `getClaims()` verifies the token (cached locally when the project signs with asymmetric keys)
  // and refreshes it when it is about to expire, which is what refreshes the cookies above.
  const { data } = await supabase.auth.getClaims();
  if (isUngated(request.nextUrl.pathname)) return response;

  // No token is no session, which the gate sends to the sign-in screen.
  const claims = data?.claims;
  const claimed = claims ? workspaceStateFromClaims(claims) : null;
  let state: WorkspaceSessionState | null;
  if (claimed === undefined) {
    const { data: row, error } = await supabase.rpc("current_session_state").single();
    state = error ? null : workspaceStateFromSessionRow(row as SessionStateRow | null);
  } else {
    state = claimed;
  }

  const destination =
    workspaceRedirect(state) ?? adminPageRedirect(request.nextUrl.pathname, state);
  return destination ? redirectTo(destination, request, response, authHeaders) : response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|sw.js|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
