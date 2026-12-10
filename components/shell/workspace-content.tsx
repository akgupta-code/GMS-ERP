"use client";

import { usePathname } from "next/navigation";
import { type ReactNode, useId, useLayoutEffect, useRef } from "react";
import type { RecordView } from "@/lib/factory/data";
import { useWorkspacePresentationStore } from "@/lib/stores/workspace-presentation-store";
import { cn } from "@/lib/utils";

interface WorkspaceContentProps {
  children: ReactNode;
  fixedTable?: boolean;
  view?: RecordView;
}

export function WorkspaceContent({
  children,
  fixedTable = false,
  view = "table",
}: WorkspaceContentProps) {
  const pathname = usePathname();
  const owner = useId();
  const scrollRef = useRef<HTMLDivElement>(null);
  const setPresentation = useWorkspacePresentationStore((state) => state.setPresentation);
  const clearPresentation = useWorkspacePresentationStore((state) => state.clear);
  useLayoutEffect(() => {
    // Preserve table/form scroll resets without remounting the page's state.
    if (scrollRef.current) {
      scrollRef.current.scrollTop = 0;
      scrollRef.current.scrollLeft = 0;
    }
    setPresentation(owner, pathname, view);
    return () => clearPresentation(owner);
  }, [clearPresentation, owner, pathname, setPresentation, view]);
  return (
    <div
      className={cn(
        "erp-workspace-scroll min-h-0 flex-1 overflow-y-auto bg-background dark:bg-muted/40",
        fixedTable && "md:flex md:overflow-hidden"
      )}
      ref={scrollRef}
    >
      <div
        className={cn(
          "erp-workspace-content mx-auto flex min-h-full w-full flex-col gap-8 p-5 sm:p-6 lg:p-8",
          fixedTable && "md:h-full md:min-h-0 md:pb-6"
        )}
      >
        {children}
      </div>
    </div>
  );
}
