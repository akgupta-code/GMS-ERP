"use client";

import type { Dialog } from "@base-ui/react/dialog";
import { SlidersHorizontalIcon } from "lucide-react";
import { type ReactNode, useCallback, useState } from "react";
import {
  BackDismissibleSheet,
  BackDismissibleSheetContent,
} from "@/components/sheets/shared/back-dismissible-sheet";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FieldGroup } from "@/components/ui/field";
import { SheetFooter, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { useIsMobile } from "@/hooks/use-mobile";
import { pluralize } from "@/utils/pluralize";

interface DaybookFiltersSheetProps<T> {
  /** The applied values; the draft starts from them each time the panel opens. */
  applied: T;
  /** The values with no choice set, which Clear filters puts in the draft. */
  cleared: T;
  /** How many of the values are set: the trigger's count, and whether Clear filters has anything to clear. */
  countFilters: (values: T) => number;
  /** The list's name, for the trigger and the panel title: "entries" or "history". */
  label: string;
  onApply: (values: T) => void;
  /** The panel's fields, bound to the draft they are given. */
  renderFields: (draft: T, onChange: (draft: T) => void) => ReactNode;
}

/**
 * The Day Book's Filters panel, in the record tables' pattern: a right-side sheet on a desktop and a
 * bottom sheet on a phone. Its values are a draft until Apply commits them; closing the panel any
 * other way discards the draft.
 */
export function DaybookFiltersSheet<T extends object>({
  applied,
  cleared,
  countFilters,
  label,
  onApply,
  renderFields,
}: DaybookFiltersSheetProps<T>) {
  const isMobile = useIsMobile();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<T>(applied);
  const activeFilterCount = countFilters(applied);
  const handleOpenChange = useCallback(
    (nextOpen: boolean, details: Dialog.Root.ChangeEventDetails) => {
      if (details.isCanceled) return;
      if (nextOpen) setDraft(applied);
      setOpen(nextOpen);
    },
    [applied]
  );
  const handleApply = useCallback(() => {
    onApply(draft);
    setOpen(false);
  }, [draft, onApply]);
  const handleClear = useCallback(() => setDraft(cleared), [cleared]);
  const hasDraftFilters = countFilters(draft) > 0;
  return (
    <div className="erp-mobile-filter shrink-0">
      <BackDismissibleSheet onOpenChange={handleOpenChange} open={open}>
        <SheetTrigger
          render={
            <Button
              aria-label={`Filter ${label}${activeFilterCount ? `, ${pluralize(activeFilterCount, "active filter")}` : ""}`}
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
            <SheetTitle>{`Filter ${label}`}</SheetTitle>
          </SheetHeader>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-4">
            <FieldGroup className="gap-5">{renderFields(draft, setDraft)}</FieldGroup>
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
