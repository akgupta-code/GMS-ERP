"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState, useTransition } from "react";
import { prepareMobilePageNavigation } from "@/hooks/use-mobile-back-navigation";
import { leaveToOrigin, recordEntryPush, type WorkspaceReturn } from "@/lib/workspace-return";

export function useWorkspaceNavigationState() {
  const router = useRouter();
  const [destination, setDestination] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const navigate = useCallback((href: string) => setDestination(href), []);
  useEffect(() => {
    if (!destination) return;
    let canceled = false;
    prepareMobilePageNavigation(() => {
      if (canceled) return;
      recordEntryPush(destination);
      startTransition(() => {
        router.push(destination, { scroll: false });
        setDestination(null);
      });
    });
    return () => {
      canceled = true;
    };
  }, [destination, router]);
  return { isPending, navigate };
}

export function useWorkspaceNavigation() {
  return useWorkspaceNavigationState().navigate;
}

/**
 * Leaves a form for the page its entry came from, once the form's own history entry is drained.
 * Back in history when that page is the previous entry; otherwise a replace, so the form's page
 * is not left in history for the back button to reopen.
 */
export function useWorkspaceReturn(): (returnTo: WorkspaceReturn) => void {
  const router = useRouter();
  return useCallback(
    (returnTo: WorkspaceReturn) => {
      prepareMobilePageNavigation(() =>
        leaveToOrigin(returnTo, {
          back: () => window.history.back(),
          replace: (href) => router.replace(href, { scroll: false }),
        })
      );
    },
    [router]
  );
}
