import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface DetailFooterProps {
  children?: ReactNode;
  className?: string;
  extraActions?: ReactNode;
}

/** The details sheet's action row, with the caller's module actions appended after its own. */
export function DetailFooter({ children, className, extraActions }: DetailFooterProps) {
  if (!(children || extraActions)) return null;
  return (
    <div className={cn("erp-record-details-footer flex flex-wrap gap-2", className)}>
      {children}
      {extraActions}
    </div>
  );
}
