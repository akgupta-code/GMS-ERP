"use client";

import { factoryDayKey } from "@/lib/daybook/factory-time";
import type { DaybookDayGroup } from "@/lib/daybook/group-entries";

const DAY_MS = 86_400_000;

/** Whole factory days from a `YYYY-MM-DD` key to another. */
function daysBetween(key: string, today: string): number {
  return Math.round((Date.parse(`${today}T00:00:00Z`) - Date.parse(`${key}T00:00:00Z`)) / DAY_MS);
}

interface DaybookDayHeadingProps {
  group: DaybookDayGroup;
}

/**
 * A day's heading with its entry count and, for days older than yesterday, how long ago. It sits
 * directly below the app bar, which is outside the scrolling area, so it never tucks under the bar.
 * The scroller paints muted at 40% over the page background, so the sticky layer is the background
 * with the same muted tint over it; that matches the scroller exactly and keeps the entries from
 * showing through.
 */
export function DaybookDayHeading({ group }: DaybookDayHeadingProps) {
  const age = daysBetween(group.key, factoryDayKey());
  const count = group.entries.length;
  return (
    <div className="sticky top-0 z-20 bg-background">
      <div className="bg-muted/40 py-2">
        <h2 className="flex flex-wrap items-baseline gap-x-3 gap-y-1 [overflow-wrap:anywhere]">
          <span className="font-heading font-semibold text-lg">{group.label}</span>
          <span className="font-normal text-muted-foreground text-xs">
            {count === 1 ? "1 entry" : `${count} entries`}
          </span>
          {age >= 2 ? (
            <span className="font-normal text-muted-foreground text-xs">{`${age} days ago`}</span>
          ) : null}
        </h2>
      </div>
    </div>
  );
}
