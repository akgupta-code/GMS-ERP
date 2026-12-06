"use client";

import { ArrowLeftIcon, ArrowRightIcon } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { DaybookEntryDetails } from "@/components/sheets/daybook-entry-details";
import {
  BackDismissibleSheet,
  BackDismissibleSheetContent,
} from "@/components/sheets/shared/back-dismissible-sheet";
import { Button } from "@/components/ui/button";
import { SheetHeader, SheetTitle } from "@/components/ui/sheet";
import type { DaybookEntry, DaybookHistoryRow } from "@/types/daybook";

/**
 * The list an open entry moves through. The page that owns the list supplies it, and it is absent for
 * a notification's deep link, which has no list.
 */
export interface DaybookEntryNavigation {
  hasNext: boolean;
  hasPrevious: boolean;
  next: () => void;
  /** Opens another row of the list, as a card does. */
  open: (row: DaybookEntry) => void;
  previous: () => void;
  /**
   * The row after the given one in the list, fetching the next page when that row is the last one
   * loaded. Read before a Done removes the entry from the list.
   */
  successorOf: (entryId: string) => Promise<DaybookEntry | null>;
}

interface DaybookEntrySheetProps {
  entryId: string;
  /** The address the sheet's history entry carries (phones), with this entry's `entry=` parameter. */
  historyUrl?: string;
  /** The list the entry belongs to, for Previous, Next and Done-and-next. */
  navigation?: DaybookEntryNavigation;
  /**
   * Reports whether moving away would lose typed text (the edit form is open or the note is unsaved).
   * The page uses it to ignore J and K while the sheet holds such text.
   */
  onLockChange?: (locked: boolean) => void;
  onOpenChange: (open: boolean) => void;
  /** The entry is no longer visible to this member, so the page drops it from the address. */
  onUnavailable?: () => void;
  open: boolean;
  /** The feed or History row the sheet opened from. A notification's deep link has none. */
  preview?: DaybookEntry | DaybookHistoryRow;
  /**
   * Changes each time the sheet is shown for an entry. The sheet stays mounted, so its history entry
   * moves in place from one entry to the next; this resets what belongs to the previous entry.
   */
  session: number;
  /** The address names no entry this member can see: the sheet shows the removed notice without a read. */
  unavailable?: boolean;
}

/** One day book entry, opened from a card, a History row or a notification. */
export function DaybookEntrySheet({
  entryId,
  historyUrl,
  navigation,
  onLockChange,
  onUnavailable,
  onOpenChange,
  open,
  preview,
  session,
  unavailable,
}: DaybookEntrySheetProps) {
  const [editing, setEditing] = useState(false);
  const [noteDirty, setNoteDirty] = useState(false);
  const [shownSession, setShownSession] = useState(session);
  if (shownSession !== session) {
    setShownSession(session);
    setEditing(false);
    setNoteDirty(false);
  }
  // Moving would discard the edit form or an unsaved note, so the steps wait for it.
  const locked = editing || noteDirty;
  useEffect(() => {
    onLockChange?.(locked);
  }, [locked, onLockChange]);
  useEffect(() => () => onLockChange?.(false), [onLockChange]);

  const close = useCallback(() => onOpenChange(false), [onOpenChange]);
  const successorOf = useCallback(
    () => navigation?.successorOf(entryId) ?? Promise.resolve(null),
    [entryId, navigation]
  );
  // A Done moves on to the next entry of the list, or closes when there is none. With an unsaved note
  // the sheet stays on the entry: the Done has happened, and the note is still to be saved.
  const advanceAfterDone = useCallback(
    (next: DaybookEntry | null) => {
      if (noteDirty) return;
      if (next && navigation) navigation.open(next);
      else close();
    },
    [close, navigation, noteDirty]
  );
  return (
    <BackDismissibleSheet historyUrl={historyUrl} onOpenChange={onOpenChange} open={open}>
      <BackDismissibleSheetContent
        className="erp-mobile-overlay erp-details-sheet"
        data-daybook-entry-sheet=""
      >
        <SheetHeader>
          {/* The close button sits top-right (44px on a phone), so the row keeps clear of it. The steps
              are in the footer on a phone, where the thumb reaches them. */}
          <div className="flex items-center justify-between gap-2 pr-12">
            <SheetTitle className="min-w-0 truncate">
              {editing ? "Edit entry" : "Day book entry"}
            </SheetTitle>
            {navigation && !editing ? (
              <div className="hidden shrink-0 items-center gap-1 md:flex">
                <Button
                  aria-keyshortcuts="K"
                  aria-label="Previous entry"
                  disabled={locked || !navigation.hasPrevious}
                  onClick={navigation.previous}
                  size="icon-sm"
                  variant="ghost"
                >
                  <ArrowLeftIcon aria-hidden="true" />
                </Button>
                <Button
                  aria-keyshortcuts="J"
                  aria-label="Next entry"
                  disabled={locked || !navigation.hasNext}
                  onClick={navigation.next}
                  size="icon-sm"
                  variant="ghost"
                >
                  <ArrowRightIcon aria-hidden="true" />
                </Button>
              </div>
            ) : null}
          </div>
        </SheetHeader>
        <div className="erp-details-content min-h-0 flex-1 overflow-y-auto p-5">
          <DaybookEntryDetails
            editing={editing}
            entryId={entryId}
            key={session}
            locked={noteDirty}
            navigation={navigation}
            nextAfterDone={Boolean(navigation?.hasNext) && !noteDirty}
            onClosed={close}
            onDoneNext={advanceAfterDone}
            onEditingChange={setEditing}
            onNoteDirtyChange={setNoteDirty}
            onUnavailable={onUnavailable}
            preview={preview}
            successorOf={navigation ? successorOf : undefined}
            unavailable={unavailable}
          />
        </div>
      </BackDismissibleSheetContent>
    </BackDismissibleSheet>
  );
}
