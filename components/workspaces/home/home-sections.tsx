"use client";

import { HomeListGroup } from "@/components/workspaces/home/home-list-group";
import { ERP_NAVIGATION } from "@/constants/erp-navigation";
import type { HomeGroup } from "@/types/home";

/** Each section's navigation group id, read from the sidebar's items. */
const SECTION_NAV_GROUP = new Map<string, string>(
  ERP_NAVIGATION.items.map((item): [string, string] => [item.section, item.group])
);

/** The sections bucketed under their navigation groups, in the sidebar's group order. */
function groupSections(groups: HomeGroup[]) {
  return ERP_NAVIGATION.groups.flatMap((navGroup) => {
    const sections = groups.filter((group) => SECTION_NAV_GROUP.get(group.id) === navGroup.id);
    return sections.length > 0 ? [{ id: navGroup.id, label: navGroup.label, sections }] : [];
  });
}

interface HomeSectionsProps {
  groups: HomeGroup[];
  onNewDaybookEntry: () => void;
}

export function HomeSections({ groups, onNewDaybookEntry }: HomeSectionsProps) {
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6">
      {groupSections(groups).map((navGroup) => (
        <HomeListGroup
          key={navGroup.id}
          label={navGroup.label}
          onNewDaybookEntry={onNewDaybookEntry}
          sections={navGroup.sections}
        />
      ))}
    </div>
  );
}
