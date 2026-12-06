"use client";

import { DaybookChangeRows } from "@/components/sheets/daybook-change-rows";
import type { DaybookChange, DaybookContent } from "@/lib/daybook/changes";

interface DaybookChangesProps {
  /** The fields that changed since the administrator last viewed the entry. */
  changes: DaybookChange[];
  /** The entry as it stands now. */
  current: DaybookContent;
  /** The content the administrator last viewed, or `null` when the view holds none. */
  earlier: DaybookContent | null;
}

/** The changed-after-view warning and the entry as it changed since the administrator last viewed it. */
export function DaybookChanges({ changes, current, earlier }: DaybookChangesProps) {
  return (
    <section
      aria-label="Changed after you last viewed it"
      className="flex flex-col gap-3 border border-destructive/40 bg-destructive/5 p-4"
    >
      <p className="font-medium text-destructive text-sm" role="alert">
        This entry changed after you last viewed it.
      </p>
      {changes.length > 0 && earlier !== null ? (
        <DaybookChangeRows current={current} earlier={earlier} />
      ) : null}
    </section>
  );
}
