"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState, useTransition } from "react";
import { prepareMobilePageNavigation } from "@/hooks/use-mobile-back-navigation";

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
