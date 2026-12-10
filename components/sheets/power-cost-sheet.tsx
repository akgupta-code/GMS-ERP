"use client";

import { useCallback } from "react";
import { PowerCostForm, type PowerCostSeed } from "@/components/forms/master/power-cost-form";
import {
  BackDismissibleSheet,
  BackDismissibleSheetContent,
} from "@/components/sheets/shared/back-dismissible-sheet";
import { SheetHeader, SheetTitle } from "@/components/ui/sheet";
import type { PowerCostFlow } from "@/hooks/use-power-cost-flow";

interface PowerCostSheetProps {
  flow: PowerCostFlow;
  onClose: () => void;
  /** Called once the apply succeeds; the sheet closes when it is absent. */
  onSaved?: () => void;
  open: boolean;
  /** What the sheet opened for; null while it is closed. */
  seed: PowerCostSeed | null;
}

/** The sheet's title, one per action: a new period, a correction, or a removal. */
const TITLES = {
  add: "Update power cost",
  edit: "Edit power cost",
  remove: "Remove power cost",
} as const;

/**
 * The power rate's panel: the three-input editor, its review, and a removal, in the same sheet the
 * other masters edit through. The master is singular, so the sheet is opened from the page's own
 * action or from a history row, and never from a master table. The form paints at once; its own
 * inputs fill from the history when it arrives.
 */
export function PowerCostSheet({ flow, onClose, onSaved, open, seed }: PowerCostSheetProps) {
  const changeOpen = useCallback(
    (next: boolean) => {
      if (!next) {
        onClose();
      }
    },
    [onClose]
  );
  return (
    <BackDismissibleSheet onOpenChange={changeOpen} open={open}>
      <BackDismissibleSheetContent className="erp-mobile-overlay erp-details-sheet">
        {open && seed !== null ? (
          <>
            <SheetHeader>
              <SheetTitle>{TITLES[seed.mode]}</SheetTitle>
            </SheetHeader>
            <PowerCostForm
              flow={flow}
              key={seed.mode === "add" ? "add" : seed.period.id}
              onCancel={onClose}
              onSaved={onSaved ?? onClose}
              seed={seed}
            />
          </>
        ) : null}
      </BackDismissibleSheetContent>
    </BackDismissibleSheet>
  );
}
