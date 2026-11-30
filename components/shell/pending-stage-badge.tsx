import { Badge } from "@/components/ui/badge";
import { getNavigationCountLabel, getNavigationCountUnit } from "@/lib/shell/navigation";
import type { WorkspaceSection } from "@/lib/shell/workspace";

export function PendingStageBadge({
  count,
  section,
}: {
  count: number;
  section: WorkspaceSection;
}) {
  if (count <= 0) {
    return null;
  }
  const label = getNavigationCountLabel(section, count);
  return (
    <Badge aria-label={label} title={label} variant="secondary">
      {count}
      <span className="sr-only">{` ${getNavigationCountUnit(section, count)}`}</span>
    </Badge>
  );
}
