"use client";

import type { ReactNode } from "react";
import { useId } from "react";

interface ModuleCardProps {
  children: ReactNode;
  /** An optional action pinned to the card's bottom edge. */
  footer?: ReactNode;
  /** The current value of the module, read next to its title. */
  status?: ReactNode;
  title: string;
}

/** One settings module: a titled header with its current value, a body, and an optional footer action. */
export function ModuleCard({ children, footer, status, title }: ModuleCardProps) {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId} className="flex min-w-0 flex-col border bg-card">
      <div className="flex items-center justify-between gap-3 border-b px-4 py-3">
        <h2 className="font-heading font-semibold text-lg" id={headingId}>
          {title}
        </h2>
        {status}
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-3 p-4">{children}</div>
      {footer ? <div className="border-t px-4 py-3">{footer}</div> : null}
    </section>
  );
}
