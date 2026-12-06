"use client";

import type { Dialog } from "@base-ui/react/dialog";
import { SlidersHorizontalIcon } from "lucide-react";
import { useCallback, useState } from "react";
import { RecordFacetField } from "@/components/forms/fields/record-facet-field";
import { RecordFilterField } from "@/components/forms/fields/record-filter-field";
import { RecordRangeFields } from "@/components/forms/fields/record-range-fields";
import {
  BackDismissibleSheet,
  BackDismissibleSheetContent,
} from "@/components/sheets/shared/back-dismissible-sheet";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FieldGroup } from "@/components/ui/field";
import { SheetFooter, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { RECORD_DIMENSION_FILTERS } from "@/constants/record-filters";
import { useIsMobile } from "@/hooks/use-mobile";
import type { RecordFacetDefinition } from "@/types/record-filters";
import type { RecordTableSelectFilter, TableFilters } from "@/types/record-table";
import { pluralize } from "@/utils/pluralize";
import { getOperationalFilterCount } from "@/utils/record-filters";
import { resetTableFilters } from "@/utils/record-table";

interface RecordFiltersSheetProps {
  activeFilterCount: number;
  dateLabel?: string;
  definitions: RecordFacetDefinition[];
  dimensions?: boolean;
  filters: TableFilters;
  onApply: (filters: TableFilters) => void;
  statusFilter?: RecordTableSelectFilter;
  title: string;
}

export function RecordFiltersSheet({
  activeFilterCount,
  dateLabel,
  definitions,
  dimensions,
  filters,
  onApply,
  statusFilter,
  title,
}: RecordFiltersSheetProps) {
  const isMobile = useIsMobile();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<TableFilters>(filters);
  const defaultStatus = statusFilter?.defaultValue ?? "all";
  const handleOpenChange = useCallback(
    (nextOpen: boolean, details: Dialog.Root.ChangeEventDetails) => {
      if (details.isCanceled) return;
      if (nextOpen) setDraft(filters);
      setOpen(nextOpen);
    },
    [filters]
  );
  const handleApply = useCallback(() => {
    onApply(draft);
    setOpen(false);
  }, [draft, onApply]);
  const handleClear = useCallback(() => setDraft((current) => resetTableFilters(current)), []);
  const handleStatusChange = useCallback(
    (value: string | null) =>
      setDraft((current) => ({ ...current, page: 1, status: value ?? defaultStatus })),
    [defaultStatus]
  );
  const hasDraftFilters =
    getOperationalFilterCount(
      draft,
      definitions.map((definition) => definition.key)
    ) > 0 ||
    draft.status !== defaultStatus ||
    Boolean(draft.search);
  return (
    <div className="erp-mobile-filter shrink-0">
      <BackDismissibleSheet onOpenChange={handleOpenChange} open={open}>
        <SheetTrigger
          render={
            <Button
              aria-label={`Filter ${title.toLowerCase()}${activeFilterCount ? `, ${pluralize(activeFilterCount, "active filter")}` : ""}`}
              variant="outline"
            />
          }
        >
          <SlidersHorizontalIcon aria-hidden="true" data-icon="inline-start" />
          <span className="hidden md:inline">Filters</span>
          {activeFilterCount > 0 ? (
            <Badge className="erp-filter-count" variant="secondary">
              {activeFilterCount}
            </Badge>
          ) : null}
        </SheetTrigger>
        <BackDismissibleSheetContent
          aria-describedby={undefined}
          className="erp-mobile-overlay erp-filter-sheet max-h-[90dvh] md:max-h-none"
          side={isMobile ? "bottom" : "right"}
        >
          <SheetHeader>
            <SheetTitle>Filter {title.toLowerCase()}</SheetTitle>
          </SheetHeader>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-4">
            <FieldGroup className="gap-5">
              {dateLabel ? (
                <RecordRangeFields
                  filters={draft}
                  label={dateLabel}
                  maxKey="to"
                  minKey="from"
                  onChange={setDraft}
                  type="date"
                />
              ) : null}
              {statusFilter ? (
                <RecordFilterField
                  filter={statusFilter}
                  onValueChange={handleStatusChange}
                  value={draft.status}
                />
              ) : null}
              {definitions.map((definition) => (
                <RecordFacetField
                  definition={definition}
                  filters={draft}
                  key={definition.key}
                  onChange={setDraft}
                />
              ))}
              {dimensions
                ? RECORD_DIMENSION_FILTERS.map((range) => (
                    <RecordRangeFields
                      filters={draft}
                      key={range.min}
                      label={range.label}
                      maxKey={range.max}
                      minKey={range.min}
                      onChange={setDraft}
                      type="number"
                    />
                  ))
                : null}
            </FieldGroup>
          </div>
          <SheetFooter className="shrink-0 flex-row border-t">
            <Button
              className="flex-1"
              disabled={!hasDraftFilters}
              onClick={handleClear}
              type="button"
              variant="outline"
            >
              Clear filters
            </Button>
            <Button className="flex-1" onClick={handleApply} type="button">
              Apply
            </Button>
          </SheetFooter>
        </BackDismissibleSheetContent>
      </BackDismissibleSheet>
    </div>
  );
}
