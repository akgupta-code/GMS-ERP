"use client";

import { FileIcon, SearchIcon } from "lucide-react";
import { useRole } from "@/components/providers/role-provider";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { RECORD_SECTION_CONFIG } from "@/constants/record-sections";
import type { RecordSection } from "@/lib/factory/record-sections";

const firstEntryDescriptions: Record<RecordSection, string> = {
  blocks: "Create your first purchase to start the factory flow.",
  bookings: "Start measurement from an available inventory lot to create a sale booking.",
  dispatches: "Save a sale booking, then review its loading details before dispatch.",
  lots: "Finish processing slabs, then create a lot to move them into inventory.",
  pieces: "Receive purchased blocks, then dress them into pieces.",
  processing: "Complete a sawing job, then log grinding, curing, and polishing for its slabs.",
  receiving: "Create a block purchase first, then receive the blocks at the factory.",
  sales: "Dispatch a sale booking to record your first completed sale.",
  sawing: "Dress a received block first, then create a sawing job for a piece.",
  slabs: "Slabs appear here when you complete a sawing job.",
};

/**
 * The wording of an empty list that has no record section. `filteredTitle` replaces the generic
 * "No matching records" and drops the description, as the table's own filtered empty text does.
 */
export interface RecordEmptyStateCopy {
  description?: string;
  filteredTitle?: string;
  title: string;
}

type RecordEmptyStateProps = {
  hasActiveFilters?: boolean;
  hasRecords: boolean;
  onClearFilters: () => void;
} & (
  | { copy?: undefined; section: RecordSection }
  | { copy: RecordEmptyStateCopy; section?: undefined }
);

export function RecordEmptyState({
  copy,
  hasActiveFilters = true,
  hasRecords,
  onClearFilters,
  section,
}: RecordEmptyStateProps) {
  const { role } = useRole();
  const isDispatchQueueEmpty = section === "dispatches" && !hasActiveFilters;
  const sectionCopy: RecordEmptyStateCopy | undefined =
    section === undefined
      ? undefined
      : {
          description:
            section === "blocks" && role === "admin"
              ? "Add a quarry with its colours in Master data, then create your first purchase to start the factory flow."
              : firstEntryDescriptions[section],
          title: `No ${RECORD_SECTION_CONFIG[section].label.toLowerCase()} yet`,
        };
  const base = copy ?? sectionCopy;
  let title = base?.title ?? "";
  let description = base?.description;
  if (hasRecords) {
    title = base?.filteredTitle ?? "No matching records";
    description = base?.filteredTitle === undefined ? "Try another search or filter." : undefined;
  }
  if (isDispatchQueueEmpty) title = "No bookings awaiting dispatch";

  return (
    <Empty>
      <EmptyHeader>
        <EmptyMedia variant="icon">{hasRecords ? <SearchIcon /> : <FileIcon />}</EmptyMedia>
        <EmptyTitle>{title}</EmptyTitle>
        {isDispatchQueueEmpty || description === undefined ? null : (
          <EmptyDescription>{description}</EmptyDescription>
        )}
      </EmptyHeader>
      {hasRecords && !isDispatchQueueEmpty ? (
        <EmptyContent>
          <Button onClick={onClearFilters} variant="outline">
            Clear filters
          </Button>
        </EmptyContent>
      ) : null}
    </Empty>
  );
}
