"use client";

import { useCallback, useEffect, useState } from "react";
import type { DaybookEntry } from "@/types/daybook";

/** Where a list can fetch more rows. The feed and History append the next chunk as the list scrolls. */
export interface DaybookListPager {
  hasNext: boolean;
  hasPrevious: boolean;
  loadNext: () => void;
  loadPrevious: () => void;
}

interface DaybookEntryStepperInput {
  /** The entry the sheet shows, or the keyboard's highlighted entry. */
  currentId: string | null;
  /** Shows a row: the sheet's entry, or the highlight when the sheet is closed. */
  open: (row: DaybookEntry) => void;
  pager: DaybookListPager;
  /** The loaded rows, in the order the list shows them. */
  rows: readonly DaybookEntry[];
}

/** The row after the given one among the loaded rows; `null` when it is the last or not in the list. */
export function rowAfter(rows: readonly DaybookEntry[], entryId: string): DaybookEntry | null {
  const at = rows.findIndex((row) => row.id === entryId);
  return at < 0 ? null : (rows[at + 1] ?? null);
}

export interface DaybookEntryStepper {
  hasNext: boolean;
  hasPrevious: boolean;
  /** The current entry is one of the loaded rows, so previous and next mean something. */
  inList: boolean;
  next: () => void;
  previous: () => void;
}

interface PendingStep {
  direction: 1 | -1;
  /** The row the step started from; after the page loads, the step continues from its place. */
  fromId: string;
}

/**
 * Moves through an ordered list one entry at a time. At the loaded edge it asks the pager for more
 * rows and then opens the first row that arrived, or the last one when moving back. A current entry
 * that is not in the list (a notification's deep link) has no list context.
 */
export function useDaybookEntryStepper({
  currentId,
  open,
  pager,
  rows,
}: DaybookEntryStepperInput): DaybookEntryStepper {
  const [pending, setPending] = useState<PendingStep | null>(null);
  const index = rows.findIndex((row) => row.id === currentId);
  const inList = index >= 0;

  const step = useCallback(
    (direction: 1 | -1) => {
      const current = rows.findIndex((row) => row.id === currentId);
      if (current < 0) {
        // Nothing is highlighted yet, so the first row is the one to show.
        const [first] = rows;
        if (first) open(first);
        return;
      }
      const target = rows[current + direction];
      if (target) {
        setPending(null);
        open(target);
        return;
      }
      const more = direction > 0 ? pager.hasNext : pager.hasPrevious;
      if (!more) return;
      const from = rows[current];
      if (from) setPending({ direction, fromId: from.id });
      if (direction > 0) pager.loadNext();
      else pager.loadPrevious();
    },
    [currentId, open, pager, rows]
  );

  // A page that has just arrived: continue from the row the step started on, or take the page's
  // first (or last) row when the page was replaced.
  useEffect(() => {
    if (pending === null) return;
    const at = rows.findIndex((row) => row.id === pending.fromId);
    if (at < 0) {
      const edge = pending.direction > 0 ? rows[0] : rows.at(-1);
      if (edge) {
        setPending(null);
        open(edge);
      }
      return;
    }
    const target = rows[at + pending.direction];
    if (target) {
      setPending(null);
      open(target);
    }
  }, [open, pending, rows]);

  const next = useCallback(() => step(1), [step]);
  const previous = useCallback(() => step(-1), [step]);

  return {
    hasNext: inList && (index < rows.length - 1 || pager.hasNext),
    hasPrevious: inList && (index > 0 || pager.hasPrevious),
    inList,
    next,
    previous,
  };
}
