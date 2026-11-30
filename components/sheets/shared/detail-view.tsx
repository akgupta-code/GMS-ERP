"use client";

import type { ReactNode } from "react";
import { RecordNotes } from "@/components/shared/record-notes";
import { cn } from "@/lib/utils";

/**
 * One sheet line. An `undefined` value is still waiting for the detail read and paints a skeleton;
 * a known-empty value (`""`, `"—"`) keeps the line out, exactly as the sheets have always done,
 * unless `keepEmpty` marks a line whose `—` the sheet has always printed (the lot's own name and
 * source).
 */
export type DetailRow = [label: string, value: string | undefined, keepEmpty?: boolean];

interface DetailValueProps {
  children?: ReactNode;
  className?: string;
  /** The value is only the detail read's: paint a non-text skeleton in its place. */
  pending?: boolean;
}

/** A value that may still be on its way from the detail read. */
export function DetailValue({ children, className, pending = false }: DetailValueProps) {
  // A span, not the `Skeleton` div: the slot sits inside a heading, a paragraph or a `dd`.
  return pending ? (
    <span
      aria-hidden="true"
      className={cn(
        "inline-block h-4 w-24 animate-pulse rounded-none bg-muted align-middle",
        className
      )}
    />
  ) : (
    children
  );
}

/** The label/value list every sheet section uses. */
export function DetailRows({ rows }: { rows: DetailRow[] }) {
  const visibleRows = rows.filter(
    ([, value, keepEmpty]) =>
      keepEmpty === true || value === undefined || (value.trim() !== "" && value !== "—")
  );
  if (visibleRows.length === 0) {
    return null;
  }
  return (
    <dl className="erp-detail-values mt-1 flex flex-col divide-y divide-border text-xs">
      {visibleRows.map(([label, value]) => (
        <div className="flex items-baseline justify-between gap-4 py-3" key={label}>
          <dt className="shrink-0 text-muted-foreground">{label}</dt>
          <dd className="wrap-break-word min-w-0 text-right tabular-nums">
            <DetailValue pending={value === undefined}>{value}</DetailValue>
          </dd>
        </div>
      ))}
    </dl>
  );
}

interface DetailSectionProps {
  /** The accessible name, when it differs from the visible title. */
  ariaLabel?: string;
  children: ReactNode;
  title: string;
}

/** One titled sheet section. */
export function DetailSection({ ariaLabel, children, title }: DetailSectionProps) {
  return (
    <section aria-label={ariaLabel ?? title}>
      <h4 className="font-semibold text-sm">{title}</h4>
      {children}
    </section>
  );
}

/** The Notes section: a skeleton until the detail read lands, then hidden when there are none. */
export function DetailNotes({ notes }: { notes: string | undefined }) {
  if (notes === "") {
    return null;
  }
  return (
    <section className="flex flex-col gap-2">
      <h4 className="font-semibold text-sm">Notes</h4>
      <DetailValue className="h-10 w-full" pending={notes === undefined}>
        <RecordNotes notes={notes ?? ""} />
      </DetailValue>
    </section>
  );
}
