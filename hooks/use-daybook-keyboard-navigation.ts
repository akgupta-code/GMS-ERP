"use client";

import { type RefObject, useEffect } from "react";
import type { DaybookEntry } from "@/types/daybook";

/** Where typing happens: a key that means text there is never a shortcut. */
const TEXT_TARGET_SELECTOR =
  "input, textarea, select, [contenteditable=''], [contenteditable='true'], [role='combobox'], [role='listbox'], [role='option']";
/** Where Enter already activates the control, so the shortcut must not open a row as well. */
const CONTROL_SELECTOR = "button, a[href], [role='button'], [role='link']";
/** The one dialog the shortcuts work beside: the entry sheet itself. */
const ENTRY_SHEET_ATTRIBUTE = "data-daybook-entry-sheet";
/** The keys that move the highlight, and the direction each one moves it in. */
const MOVE_KEYS: Readonly<Record<string, 1 | -1>> = {
  ArrowDown: 1,
  ArrowUp: -1,
  j: 1,
  k: -1,
};

interface DaybookKeyboardNavigationInput {
  activeEntryId: string | null;
  /** Desktop only, and only while no other surface (quick add) is open. */
  enabled: boolean;
  entries: readonly DaybookEntry[];
  /** Admin only. Marks the highlighted entry done. */
  onMarkDone?: (entry: DaybookEntry) => void;
  /** J and K (and the arrows): moves the highlight, or the sheet's entry when it is open. */
  onMove: (direction: 1 | -1) => void;
  /** Enter: opens the highlighted entry. */
  onOpen: (entry: DaybookEntry) => void;
  /** `/`: focuses the feed's search. */
  searchRef: RefObject<HTMLInputElement | null>;
  /** Set while the entry sheet is open: J and K still move, the other keys wait. */
  sheetOpen: boolean;
}

/** True when a dialog other than the entry sheet is open (quick add, a delete confirmation). */
function otherDialogOpen(): boolean {
  for (const dialog of document.querySelectorAll("[role='dialog'], [role='alertdialog']")) {
    if (!dialog.hasAttribute(ENTRY_SHEET_ATTRIBUTE)) return true;
  }
  return false;
}

/**
 * Whether a key press is a shortcut candidate at all: not already handled, not a modifier chord, not
 * typed into a field, and not under another dialog.
 */
function isShortcutCandidate(event: KeyboardEvent): boolean {
  if (event.defaultPrevented || event.isComposing) return false;
  if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return false;
  const target = event.target instanceof Element ? event.target : null;
  if (target?.closest(TEXT_TARGET_SELECTOR)) return false;
  return !otherDialogOpen();
}

interface RowShortcuts {
  onMarkDone?: (entry: DaybookEntry) => void;
  onOpen: (entry: DaybookEntry) => void;
  searchRef: RefObject<HTMLInputElement | null>;
}

/** The keys that act on the feed with the sheet closed: search, open and mark done. */
function runRowShortcut(
  event: KeyboardEvent,
  active: DaybookEntry | null,
  shortcuts: RowShortcuts
): void {
  const { key, target } = event;
  if (key === "/") {
    event.preventDefault();
    shortcuts.searchRef.current?.focus();
    return;
  }
  if (active === null) return;
  if (key === "Enter") {
    // A focused control already takes Enter as its own click.
    if (target instanceof Element && target.closest(CONTROL_SELECTOR)) return;
    event.preventDefault();
    shortcuts.onOpen(active);
    return;
  }
  if ((key === "d" || key === "D") && shortcuts.onMarkDone) {
    event.preventDefault();
    shortcuts.onMarkDone(active);
  }
}

/**
 * Desktop keys for the day book feed: J and K (or the arrows) move through the entries, Enter opens
 * the highlighted one, D marks it done (admin) and `/` focuses search. J and K also work with the
 * entry sheet open; the other keys wait for the sheet to close.
 */
export function useDaybookKeyboardNavigation({
  activeEntryId,
  enabled,
  entries,
  onMarkDone,
  onMove,
  onOpen,
  searchRef,
  sheetOpen,
}: DaybookKeyboardNavigationInput): void {
  useEffect(() => {
    if (!enabled) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (!isShortcutCandidate(event)) return;
      const { key } = event;
      const direction = MOVE_KEYS[key];
      if (direction !== undefined) {
        event.preventDefault();
        onMove(direction);
        return;
      }
      if (sheetOpen) return;
      const active = entries.find((entry) => entry.id === activeEntryId) ?? null;
      runRowShortcut(event, active, { onMarkDone, onOpen, searchRef });
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeEntryId, enabled, entries, onMarkDone, onMove, onOpen, searchRef, sheetOpen]);

  // The highlighted entry stays in view as the highlight moves.
  useEffect(() => {
    if (!enabled || activeEntryId === null) return;
    document
      .querySelector<HTMLElement>(`[data-daybook-entry-id="${CSS.escape(activeEntryId)}"]`)
      ?.scrollIntoView({ block: "nearest" });
  }, [activeEntryId, enabled]);
}
