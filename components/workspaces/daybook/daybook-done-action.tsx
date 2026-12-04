"use client";

import { CheckIcon, LoaderCircleIcon, RotateCcwIcon } from "lucide-react";
import { type ReactNode, useCallback } from "react";
import { Button } from "@/components/ui/button";
import type { DaybookEntry } from "@/types/daybook";

/**
 * A row action's box. On a phone it is 44px tall and sits on the card's footer row, right-aligned, so
 * the title takes the full card width. From the desktop breakpoint it is 24px beside the title, lifted
 * 2px so its centre sits on the row's first line.
 */
const ROW_ACTION_CLASS =
  "relative z-10 ml-auto h-11 shrink-0 px-3 md:ml-0 md:-mt-0.5 md:h-6 md:px-2";

interface RowActionProps {
  ariaLabel: string;
  icon: ReactNode;
  label: string;
  onRun: () => void;
  /** The action's request is in flight. */
  pending: boolean;
}

/** An action beside an entry's open target. It is a sibling of that target, never nested in it. */
function RowAction({ ariaLabel, icon, label, onRun, pending }: RowActionProps) {
  return (
    <Button
      aria-label={ariaLabel}
      className={ROW_ACTION_CLASS}
      disabled={pending}
      onClick={onRun}
      size="xs"
      variant="outline"
    >
      {pending ? (
        <LoaderCircleIcon
          aria-hidden="true"
          className="motion-safe:animate-spin"
          data-icon="inline-start"
        />
      ) : (
        icon
      )}
      {label}
    </Button>
  );
}

interface DaybookDoneActionProps {
  entry: DaybookEntry;
  onMarkDone: (entry: DaybookEntry) => void;
  /** The Done for this entry is in flight. */
  pending: boolean;
}

/** The admin's Done for a pending entry, beside the card's open target. */
export function DaybookDoneAction({ entry, onMarkDone, pending }: DaybookDoneActionProps) {
  const markDone = useCallback(() => onMarkDone(entry), [entry, onMarkDone]);
  return (
    <RowAction
      ariaLabel={`Mark ${entry.code} done`}
      icon={<CheckIcon aria-hidden="true" data-icon="inline-start" />}
      label="Done"
      onRun={markDone}
      pending={pending}
    />
  );
}

interface DaybookReopenActionProps {
  entry: DaybookEntry;
  onReopen: (entry: DaybookEntry) => void;
  /** The Reopen for this entry is in flight. */
  pending: boolean;
}

/** The administrator's Reopen for a done entry in History, beside the card's open target. */
export function DaybookReopenAction({ entry, onReopen, pending }: DaybookReopenActionProps) {
  const reopen = useCallback(() => onReopen(entry), [entry, onReopen]);
  return (
    <RowAction
      ariaLabel={`Reopen ${entry.code}`}
      icon={<RotateCcwIcon aria-hidden="true" data-icon="inline-start" />}
      label="Reopen"
      onRun={reopen}
      pending={pending}
    />
  );
}
