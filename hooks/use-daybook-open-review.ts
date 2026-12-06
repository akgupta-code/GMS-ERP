"use client";

import { useEffect, useRef, useState } from "react";
import type { DaybookSheetEntry } from "@/lib/daybook/sheet-entry";
import { useRecordDaybookView } from "@/queries/daybook/use-record-daybook-view";
import type { DaybookEntryDetail } from "@/types/daybook";

interface DaybookOpenReviewInput {
  /** The detail read this open made, once it has landed. */
  detail: DaybookEntryDetail | undefined;
  /** Whether that detail read was made for this open and has landed. */
  detailFresh: boolean;
  /** The list row the sheet opened from, or `undefined` for a deep link. */
  entry: DaybookSheetEntry | undefined;
  entryId: string;
  isAdmin: boolean;
  /** The view was credited with content newer than what the sheet shows: read the entry again. */
  onRevisionAhead: () => void;
  userId: string;
}

/**
 * What an opened entry tells an administrator, and the view it records. An ordinary row records the view
 * as soon as the sheet opens: the view stamps the entry's current content revision, and the sheet then
 * checks that revision against the content it shows (see `onRevisionAhead`).
 *
 * A changed entry, or one with no row, is read before the view is recorded. The read holds the earlier
 * content the change warning compares against, and a view recorded first would replace that content with
 * the current one. The read is therefore the one thing that must land before the view, and only then.
 */
export function useDaybookOpenReview({
  detail,
  detailFresh,
  entry,
  entryId,
  isAdmin,
  onRevisionAhead,
  userId,
}: DaybookOpenReviewInput): DaybookEntryDetail | null {
  const { mutate: recordView } = useRecordDaybookView(userId);
  const [changedAtOpen, setChangedAtOpen] = useState<DaybookEntryDetail | null>(null);
  const handled = useRef(false);

  useEffect(() => {
    if (!isAdmin || handled.current) return;
    const readFirst = entry === undefined || entry.changedSinceView === true;
    if (readFirst) {
      if (detail === undefined || !detailFresh) return;
      if (detail.changedSinceView === true) setChangedAtOpen(detail);
    } else if (entry === undefined) {
      return;
    }
    handled.current = true;
    // What the sheet shows when the view is recorded: the fresh read when there is one, else the row.
    const shown = detail?.contentRevision ?? entry?.contentRevision;
    recordView(
      { entryId },
      {
        onSuccess: (viewed) => {
          if (shown !== undefined && viewed.contentRevision > shown) onRevisionAhead();
        },
      }
    );
  }, [detail, detailFresh, entry, entryId, isAdmin, onRevisionAhead, recordView]);

  return changedAtOpen;
}
