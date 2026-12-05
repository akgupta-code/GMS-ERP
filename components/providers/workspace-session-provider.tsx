"use client";

import type { Session } from "@supabase/supabase-js";
import { type ReactNode, Suspense, useEffect, useState } from "react";
import { ApprovalNotificationListener } from "@/components/erp/approval-notification-listener";
import { ErpRootShell } from "@/components/erp/erp-root-shell";
import { AppWorkspaceProvider } from "@/components/providers/app-workspace-provider";
import { ContractorDataProvider } from "@/components/providers/contractor-data-provider";
import { RoleProvider } from "@/components/providers/role-provider";
import { SessionUserProvider } from "@/components/providers/session-user-provider";
import { env } from "@/env";
import { type WorkspaceSessionState, workspaceStateFromClaims } from "@/lib/auth/workspace-gate";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import { useWorkspaceSession } from "@/queries/auth/use-workspace-session";
import type { MembershipRole } from "@/types/membership";

interface SignedInSession {
  /** The access token's payload, or null when it could not be decoded. */
  claims: Record<string, unknown> | null;
  userId: string;
}

/**
 * The payload of an access token, decoded for display only: the proxy already gated the page and
 * every API route re-checks the session on the server, so nothing here decides access.
 */
function tokenClaims(accessToken: string): Record<string, unknown> | null {
  const [, payload] = accessToken.split(".");
  if (!payload) return null;
  try {
    const base64 = payload.replaceAll("-", "+").replaceAll("_", "/");
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), "=");
    const binary = atob(padded);
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
    const parsed: unknown = JSON.parse(new TextDecoder().decode(bytes));
    return typeof parsed === "object" && parsed !== null
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    // A malformed token is treated like one without claims, so the role falls back to the server.
    return null;
  }
}

/**
 * The workspace tree's session. The root layout is static, so the browser reads the local session
 * and decodes the access token's claims for the role; a token without `app_role` (the
 * access-token hook is not enabled yet) falls back to `/api/auth/session`. The subtree stays
 * unmounted until the user id is known, because every provider below requires it.
 */
export function WorkspaceSessionProvider({ children }: { children: ReactNode }) {
  const [supabase] = useState(createBrowserSupabaseClient);
  const [signedIn, setSignedIn] = useState<SignedInSession | null>(null);

  useEffect(() => {
    let cancelled = false;

    const apply = (session: Session | null) => {
      if (cancelled) return;
      if (!session) {
        setSignedIn(null);
        window.location.replace("/login");
        return;
      }
      setSignedIn({ claims: tokenClaims(session.access_token), userId: session.user.id });
    };

    const readSession = async () => {
      try {
        const { data } = await supabase.auth.getSession();
        apply(data.session);
      } catch {
        // A local read that fails leaves no session to show, so the sign-in screen comes next.
        apply(null);
      }
    };
    readSession();

    // A refresh rewrites the access token, so the role follows its claims.
    const { data } = supabase.auth.onAuthStateChange((_event, session) => apply(session));
    return () => {
      cancelled = true;
      data.subscription.unsubscribe();
    };
  }, [supabase]);

  const claimed: WorkspaceSessionState | null | undefined = signedIn
    ? workspaceStateFromClaims(signedIn.claims ?? {})
    : undefined;
  const fallback = useWorkspaceSession(signedIn !== null && claimed === undefined);
  const role: MembershipRole = claimed?.role ?? fallback.data?.role ?? "employee";
  // `null` claims are final (no membership); only a missing claim waits for the server's answer.
  const roleResolved = claimed !== undefined || !fallback.isPending;

  if (!signedIn) return null;

  return (
    <RoleProvider resolved={roleResolved} role={role}>
      <SessionUserProvider userId={signedIn.userId}>
        <AppWorkspaceProvider userId={signedIn.userId}>
          {role === "admin" && env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ? (
            <ApprovalNotificationListener />
          ) : null}
          <ContractorDataProvider userId={signedIn.userId}>
            <ErpRootShell>
              <Suspense fallback={null}>{children}</Suspense>
            </ErpRootShell>
          </ContractorDataProvider>
        </AppWorkspaceProvider>
      </SessionUserProvider>
    </RoleProvider>
  );
}
