"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useEffectEvent, useRef } from "react";
import { useSessionUserId } from "@/components/providers/session-user-provider";
import { fetchDaybookEntryLookup } from "@/fetchers/daybook";
import { isRemovedError } from "@/hooks/use-daybook-entry-actions";
import { useMobileViewport } from "@/hooks/use-mobile";
import { replacePageUrl } from "@/hooks/use-mobile-back-navigation";
import {
  type DaybookEntryReference,
  daybookEntryCode,
  parseDaybookEntryReference,
} from "@/lib/daybook/entry-reference";
import type { DaybookEntry, DaybookHistoryRow } from "@/types/daybook";

/** `href` with its `entry` parameter set to `ref`, or removed for null. Every other parameter and the hash stay. */
export function withDaybookEntry(href: string, ref: string | null): string {
  const url = new URL(href);
  if (ref === null) {
    url.searchParams.delete("entry");
  } else {
    url.searchParams.set("entry", ref);
  }
  return `${url.pathname}${url.search}${url.hash}`;
}

/** Removes `entry` from the current address without adding a history entry. */
export function clearDaybookEntryUrl(): void {
  replacePageUrl(withDaybookEntry(window.location.href, null));
}

/** An entry the page can open: its id, its `DBK-n` code when the page knows it, and its list row when a loaded page holds it. */
export interface DaybookEntryTarget {
  code: string | null;
  id: string;
  row?: DaybookEntry | DaybookHistoryRow;
}

/** The `DBK-n` code an entry is known by here: the row's own, the one passed, or a loaded row's. */
export function knownDaybookEntryCode(
  id: string,
  rows: readonly { code: string; id: string }[],
  code?: string | null
): string | null {
  return code ?? rows.find((row) => row.id === id)?.code ?? null;
}

interface DaybookEntryParamInput {
  /** The loaded list row a reference names, if a page holds it: the sheet then opens from it with no read. */
  findLoaded: (reference: DaybookEntryReference) => DaybookEntry | DaybookHistoryRow | undefined;
  /** The reference names no entry this member can see: the sheet shows that it was removed. */
  onMissing: (reference: string) => void;
  onOpen: (target: DaybookEntryTarget) => void;
  /** The entry the page shows now. An address that names it is not opened again; a missing entry's reference matches neither key. */
  opened: DaybookEntryTarget | null;
  /** Whether the sheet for `opened` is open. A closed sheet keeps its entry, so it opens nothing and clears the address. */
  sheetOpen: boolean;
}

/**
 * Opens the entry the address names, on a reload, a shared link or a notification. The address names
 * an entry by its `DBK-n` code or by its id (older links and notifications). A reference a loaded page
 * holds opens from that row; otherwise the lookup route resolves it. A phone takes the parameter out of
 * the address first, because the open sheet's history entry carries it from then on. A reference this
 * build cannot read is removed from the address and opens nothing.
 */
export function useDaybookEntryParam({
  findLoaded,
  onMissing,
  onOpen,
  opened,
  sheetOpen,
}: DaybookEntryParamInput): void {
  const entryParam = useSearchParams().get("entry");
  const isMobile = useMobileViewport();
  const userId = useSessionUserId();
  const findRow = useEffectEvent(findLoaded);
  const handleMissing = useEffectEvent(onMissing);
  const handleOpen = useEffectEvent(onOpen);
  const isOpened = useEffectEvent((reference: DaybookEntryReference) => {
    if (opened === null || !sheetOpen) return false;
    if (reference.kind === "id") return opened.id === reference.id;
    if (opened.code === daybookEntryCode(reference.number)) return true;
    return findRow(reference)?.id === opened.id;
  });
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
    const reference = parseDaybookEntryReference(entryParam);
    // The entry already open keeps its address: the sheet's own history item carries it. A phone's
    // Next, Previous or a row tap pushes that address, and clearing it would rewrite the open sheet.
    if (reference !== null && isOpened(reference)) return;
    if (isMobile || reference === null) clearDaybookEntryUrl();
    if (reference === null) return;
    const loaded = findRow(reference);
    if (loaded) {
      handleOpen({ code: loaded.code, id: loaded.id, row: loaded });
      return;
    }
    if (reference.kind === "id") {
      handleOpen({ code: null, id: reference.id });
      return;
    }
    fetchDaybookEntryLookup(userId, reference.number).then(
      (found) => {
        if (handled.current !== entryParam) return;
        // A page may have loaded while the lookup ran; its row opens with no further read.
        const row = findRow({ id: found.id, kind: "id" });
        handleOpen({ code: found.code, id: found.id, row });
      },
      (cause: unknown) => {
        if (handled.current !== entryParam) return;
        if (isRemovedError(cause)) handleMissing(entryParam);
        else clearDaybookEntryUrl();
      }
    );
  }, [entryParam, isMobile, userId]);
}
