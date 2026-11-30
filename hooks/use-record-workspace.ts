"use client";

import { useCallback, useRef, useState } from "react";
import { useRole } from "@/components/providers/role-provider";
import { useSessionUserId } from "@/components/providers/session-user-provider";
import { useRecordFilters } from "@/hooks/use-record-filters";
import type { FactoryRecord } from "@/lib/factory/data";
import type { RecordSection } from "@/lib/factory/record-sections";
import { useStageCounts } from "@/queries/stage-counts/use-stage-counts";

export function useRecordWorkspace(section: RecordSection) {
  const { role } = useRole();
  const userId = useSessionUserId();
  // The stage counts are the badge's own read; it also marks the page's first load, as the old
  // shared list load did, so the heading, badge and create action wait for one request.
  const { data: stageCounts, isPending: countsPending } = useStageCounts(userId);
  const [filters, setFilters] = useRecordFilters({ section });
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detailsOpen, setDetailsOpen] = useState(false);
  // The row the reader clicked: each table reads its own page, so the selected row is the one the
  // click carried, never a lookup in a shared list.
  const [clickedRecord, setClickedRecord] = useState<FactoryRecord | null>(null);
  // The row control that opened the details sheet, so closing it can return focus there.
  const detailsTriggerRef = useRef<HTMLElement | null>(null);
  const selectedRecord = clickedRecord?.id === selectedId ? clickedRecord : undefined;
  const selectRecord = useCallback((record: FactoryRecord) => {
    const active = document.activeElement;
    detailsTriggerRef.current =
      active instanceof HTMLElement && active !== document.body ? active : null;
    setClickedRecord(record);
    setSelectedId(record.id);
    setDetailsOpen(true);
  }, []);
  const pendingCount =
    section === "bookings" || section === "dispatches"
      ? (stageCounts?.bookings ?? 0)
      : (stageCounts?.[section] ?? 0);
  return {
    detailsOpen,
    detailsTriggerRef,
    filters,
    isLoading: countsPending,
    role,
    selectedId,
    selectedRecord,
    selectRecord,
    setDetailsOpen,
    setFilters,
    setSelectedId,
    tableProps: {
      filters,
      onFiltersChange: setFilters,
      onSelect: selectRecord,
      pendingCount,
      section,
      selectedId,
    },
  };
}
