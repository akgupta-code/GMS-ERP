import { SearchIcon } from "lucide-react";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { type MasterCategory, masterConfig } from "@/lib/masters/master-data";

interface MasterEmptyStateProps {
  category: MasterCategory;
  hasSearch: boolean;
}

export function MasterEmptyState({ category, hasSearch }: MasterEmptyStateProps) {
  const config = masterConfig[category];
  return (
    <Empty>
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <SearchIcon />
        </EmptyMedia>
        <EmptyTitle>
          {hasSearch ? "No matching records" : `No ${config.label.toLowerCase()} yet`}
        </EmptyTitle>
        <EmptyDescription>
          {hasSearch
            ? "Try another search or clear the search field."
            : `Add your first ${config.singular} to make it available in factory entries.`}
        </EmptyDescription>
      </EmptyHeader>
    </Empty>
  );
}
