import { WorkflowIcon } from "lucide-react";
import Link from "next/link";
import type { MouseEvent } from "react";
import { useRole } from "@/components/providers/role-provider";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { TRACE_SECTION_KIND } from "@/constants/trace";
import type { RecordSection } from "@/lib/factory/record-sections";
import { traceRecordHref } from "@/lib/trace/modes";
import type { TraceRecordMode } from "@/types/trace";

/** The Trace item is a link inside the menu; its click must not reach the row's own handler. */
function stopRowClick(event: MouseEvent<HTMLAnchorElement>) {
  event.stopPropagation();
}

interface TraceRowMenuItemProps {
  code: string;
  kind: TraceRecordMode;
}

/** One row's Trace item: the record's trace, opened from the record's own code. Administrators only. */
export function TraceRowMenuItem({ code, kind }: TraceRowMenuItemProps) {
  const { role } = useRole();
  if (role !== "admin") return null;
  return (
    <DropdownMenuItem
      aria-label={`Trace ${code}`}
      render={<Link href={traceRecordHref({ code, kind })} onClick={stopRowClick} />}
    >
      <WorkflowIcon aria-hidden="true" />
      Trace
    </DropdownMenuItem>
  );
}

interface TraceSectionMenuItemProps {
  code: string;
  section: RecordSection;
}

/** The Trace item for a table section, read from the shared section map; none for unmapped sections. */
export function TraceSectionMenuItem({ code, section }: TraceSectionMenuItemProps) {
  const kind = TRACE_SECTION_KIND[section];
  return kind ? <TraceRowMenuItem code={code} kind={kind} /> : null;
}
