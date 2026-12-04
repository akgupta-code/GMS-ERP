"use client";

import type { ReactNode } from "react";
import { useEffect, useState } from "react";
import { AppToaster } from "@/components/providers/app-toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { SESSION_REVALIDATION_INTERVAL_MS } from "@/constants/auth";
import { fetchSessionRevalidation } from "@/fetchers/auth";
import {
  initializeFormDraftPersistence,
  resetFormDraftStoreForUser,
} from "@/lib/stores/form-drafts";
import { clearSessionState, loadSessionState } from "@/lib/stores/session-state-store";
import { resetTablePreferencesForUser } from "@/lib/stores/table-preferences-store";
import {
  resetTableSettingsForUser,
  useTableSettingsStore,
} from "@/lib/stores/table-settings-store";
import { setActiveStorageUser } from "@/lib/stores/user-storage";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import { revalidateWorkspaceSession } from "@/lib/workspace/session-revalidation";

/**
 * Root-tree workspace provider: per-user browser storage (table settings, table preferences
 * and form drafts) and session protection. Storage resets whenever the signed-in user changes.
 */
export function AppWorkspaceProvider({
  children,
  userId,
}: {
  children: ReactNode;
  userId: string;
}) {
  const [supabase] = useState(createBrowserSupabaseClient);
  const [sessionEnded, setSessionEnded] = useState(false);

  useEffect(() => {
    setSessionEnded(false);
    // Session choices load first: a table's sorted read is enabled by the table-settings store
    // below, so the stored sort must already be in place when that read starts.
    loadSessionState(userId);
    if (setActiveStorageUser(userId)) {
      resetTableSettingsForUser();
      resetTablePreferencesForUser();
    }
    useTableSettingsStore.getState().load();
    resetFormDraftStoreForUser();
    initializeFormDraftPersistence();
  }, [userId]);

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_OUT" || (session?.user.id && session.user.id !== userId)) {
        clearSessionState();
        setSessionEnded(true);
        window.location.replace("/login");
      }
    });
    return () => data.subscription.unsubscribe();
  }, [supabase, userId]);

  useEffect(() => {
    let cancelled = false;
    let inFlight = false;
    let lastCheckedAt = 0;
    // The last settled tree stays mounted while the session is checked, so a
    // failed, slow or superseded refetch cannot end a valid session. Only a
    // refused, missing or swapped session clears the tree and leaves the page.
    const revalidateSession = async () => {
      if (document.visibilityState !== "visible" || inFlight) return;
      if (Date.now() - lastCheckedAt < SESSION_REVALIDATION_INTERVAL_MS) return;
      lastCheckedAt = Date.now();
      inFlight = true;
      try {
        const outcome = await revalidateWorkspaceSession(userId, fetchSessionRevalidation);
        if (cancelled || outcome === "keep") return;
        clearSessionState();
        setSessionEnded(true);
        window.location.replace("/login");
      } finally {
        inFlight = false;
      }
    };
    document.addEventListener("visibilitychange", revalidateSession);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", revalidateSession);
    };
  }, [userId]);

  if (sessionEnded) return null;

  return (
    <TooltipProvider>
      <AppToaster>{children}</AppToaster>
    </TooltipProvider>
  );
}
