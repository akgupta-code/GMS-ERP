"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useEffectEvent, useRef } from "react";
import { useMobileViewport } from "@/hooks/use-mobile";
import { replacePageUrl } from "@/hooks/use-mobile-back-navigation";
import { daybookEntryIdSchema } from "@/lib/validations/daybook";

/** `href` with its `entry` parameter set to `id`, or removed for null. Every other parameter and the hash stay. */
export function withDaybookEntry(href: string, id: string | null): string {
  const url = new URL(href);
  if (id === null) {
    url.searchParams.delete("entry");
  } else {
    url.searchParams.set("entry", id);
  }
  return `${url.pathname}${url.search}${url.hash}`;
}

/** Removes `entry` from the current address without adding a history entry. */
export function clearDaybookEntryUrl(): void {
  replacePageUrl(withDaybookEntry(window.location.href, null));
}

/**
 * Opens the entry the address names, on a reload, a shared link or a notification. A phone takes the
 * parameter out of the address first, because the open sheet's history entry carries it from then
 * on. An id this build rejects is removed from the address and opens nothing.
 */
export function useDaybookEntryParam(onOpen: (id: string) => void): void {
  const entryParam = useSearchParams().get("entry");
  const isMobile = useMobileViewport();
  const handleOpen = useEffectEvent(onOpen);
  const handled = useRef<string | null>(null);

  useEffect(() => {
    // The breakpoint is unknown until the first effect runs. Waiting keeps a phone from reading as a desktop.
    if (isMobile === undefined) return;
    if (entryParam === null) {
      handled.current = null;
      return;
    }
    if (handled.current === entryParam) return;
    handled.current = entryParam;
    const parsed = daybookEntryIdSchema.safeParse(entryParam);
    if (isMobile || !parsed.success) clearDaybookEntryUrl();
    if (parsed.success) handleOpen(parsed.data);
  }, [entryParam, isMobile]);
}
