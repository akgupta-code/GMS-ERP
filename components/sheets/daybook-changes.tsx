"use client";

import { DaybookChangeRows } from "@/components/sheets/daybook-change-rows";
import type { DaybookChange } from "@/lib/daybook/changes";
import type { DaybookPhoto } from "@/types/daybook";

interface DaybookChangesProps {
  changes: DaybookChange[];
  /** The photos the entry holds now. */
  currentPhotos: DaybookPhoto[];
  /** The photos the administrator last viewed. */
  earlierPhotos: DaybookPhoto[];
}

/** The changed-after-view warning and what changed since the administrator last viewed the entry. */
export function DaybookChanges({ changes, currentPhotos, earlierPhotos }: DaybookChangesProps) {
  return (
    <section
      aria-label="Changed after you last viewed it"
      className="flex flex-col gap-3 border border-destructive/40 bg-destructive/5 p-4"
    >
      <p className="font-medium text-destructive text-sm" role="alert">
        This entry changed after you last viewed it.
      </p>
      {changes.length > 0 ? (
        <DaybookChangeRows
          changes={changes}
          currentPhotos={currentPhotos}
          earlierPhotos={earlierPhotos}
        />
      ) : null}
    </section>
  );
}
