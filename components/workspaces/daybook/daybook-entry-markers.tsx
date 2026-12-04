"use client";

import { FileTextIcon, PencilIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { formatFactoryTime } from "@/lib/daybook/factory-time";
import type { DaybookEntry } from "@/types/daybook";

/** One item in a card's footer row. The row spaces its items with a gap, so no separators are needed. */
export interface DaybookMarker {
  id: string;
  node: ReactNode;
}

/**
 * The status markers a card's footer row shows, in order: changed since the admin's last view, edited
 * time, and accounting note (admin only). Returns none when none apply. The photo count is not a
 * marker, because the photo strip already shows the photos.
 */
export function daybookEntryMarkers(entry: DaybookEntry, isAdmin: boolean): DaybookMarker[] {
  const markers: DaybookMarker[] = [];
  if (isAdmin && entry.changedSinceView === true) {
    // Solid in both themes, so the text meets 4.5:1 on any card. The Badge's destructive variant
    // sets a translucent tint under `dark:`, which a plain class would not replace, so the dark
    // classes are set explicitly: text-background on destructive is 4.77:1 light, 6.89:1 dark.
    markers.push({
      id: "changed",
      node: (
        <Badge
          className="bg-destructive text-background dark:bg-destructive dark:text-background"
          variant="destructive"
        >
          Changed
          <span className="sr-only"> since you viewed</span>
        </Badge>
      ),
    });
  }
  if (entry.editedAt) {
    markers.push({
      id: "edited",
      node: (
        <span className="inline-flex items-center gap-1">
          <PencilIcon aria-hidden="true" className="size-3" />
          Edited {formatFactoryTime(entry.editedAt)}
        </span>
      ),
    });
  }
  if (isAdmin && (entry.accountingNote ?? "").trim() !== "") {
    markers.push({
      id: "note",
      node: (
        <span className="inline-flex">
          <FileTextIcon aria-hidden="true" className="size-3" />
          <span className="sr-only">Accounting note</span>
        </span>
      ),
    });
  }
  return markers;
}

export interface DaybookViewState {
  /** The admin has not opened the entry yet: it gets the new-entry dot. */
  isNew: boolean;
  /** The admin has opened it and it has not changed since: it is shown subdued, never hidden. */
  isSeen: boolean;
  /** The admin has not seen the entry's current version: it is new, or it changed since their last view. */
  isUnread: boolean;
}

/** The admin's view of an entry. Employees and rows without the flag get no state: they read as neutral. */
export function daybookViewState(entry: DaybookEntry, isAdmin: boolean): DaybookViewState {
  if (!isAdmin) return { isNew: false, isSeen: false, isUnread: false };
  const changed = entry.changedSinceView === true;
  return {
    isNew: entry.viewed === false,
    isSeen: entry.viewed === true && !changed,
    isUnread: entry.viewed === false || changed,
  };
}
