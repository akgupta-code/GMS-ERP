"use client";

import { useEffect, useRef, useState } from "react";
import { useRecordDaybookView } from "@/queries/daybook/use-record-daybook-view";
import type { DaybookEntryDetail } from "@/types/daybook";

interface DaybookOpenReviewInput {
  detail: DaybookEntryDetail | undefined;
  /** Whether the entry has been read again since this sheet opened. */
  fetchedThisOpen: boolean;
  isAdmin: boolean;
  refetch: () => unknown;
  userId: string;
}

/**
 * What an opened entry tells an administrator. A cached read can be a minute old, so the entry is
 * read again on open. Once that read lands, an administrator's view is recorded, and if the entry
 * had changed since their previous view, that content is kept for the warning. The warning stays
 * on screen for this sheet's whole life, although the recorded view clears the flag.
 */
export function useDaybookOpenReview({
  detail,
  fetchedThisOpen,
  isAdmin,
  refetch,
  userId,
}: DaybookOpenReviewInput): DaybookEntryDetail | null {
  const { mutate: recordView } = useRecordDaybookView(userId);
  const [changedAtOpen, setChangedAtOpen] = useState<DaybookEntryDetail | null>(null);
  const handled = useRef(false);

  useEffect(() => {
    refetch();
  }, [refetch]);

  useEffect(() => {
    if (!isAdmin || detail === undefined || !fetchedThisOpen || handled.current) return;
    handled.current = true;
    if (detail.changedSinceView === true) setChangedAtOpen(detail);
    recordView(detail.id);
  }, [detail, fetchedThisOpen, isAdmin, recordView]);

  return changedAtOpen;
}
