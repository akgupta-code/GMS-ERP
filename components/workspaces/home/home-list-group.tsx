import { ChevronRightIcon } from "lucide-react";
import { useId } from "react";
import { PendingStageBadge } from "@/components/shell/pending-stage-badge";
import { Button } from "@/components/ui/button";
import { HomeLink } from "@/components/workspaces/home/home-link";
import type { HomeGroup } from "@/types/home";

interface HomeListGroupProps {
  label: string;
  sections: HomeGroup[];
}

/** One navigation group: its heading and a single bordered list of its sections. */
export function HomeListGroup({ label, sections }: HomeListGroupProps) {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-2">
      <h2 className="px-4 font-medium text-muted-foreground text-xs" id={headingId}>
        {label}
      </h2>
      <ul className="divide-y border bg-card">
        {sections.map((section) => (
          <li className="flex items-center" key={section.id}>
            <HomeLink
              className="flex min-h-14 min-w-0 flex-1 items-center gap-3 py-2 pr-3 pl-4 outline-none hover:bg-muted focus-visible:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
              href={section.href}
            >
              <span
                aria-hidden="true"
                className="flex size-8 shrink-0 items-center justify-center bg-sidebar-primary/10 text-sidebar-primary"
              >
                <section.icon className="size-4" />
              </span>
              <span className="min-w-0 flex-1 truncate font-medium">{section.label}</span>
              {section.count === undefined ? null : (
                <PendingStageBadge count={section.count} section={section.id} />
              )}
              <ChevronRightIcon
                aria-hidden="true"
                className="size-4 shrink-0 text-muted-foreground"
              />
            </HomeLink>
            {section.actions.map((action) => (
              <Button
                aria-label={action.label}
                className="mr-3 h-11 min-w-11 shrink-0 gap-2 px-0 md:px-3"
                key={action.id}
                nativeButton={false}
                render={<HomeLink href={action.href} />}
                variant={action.primary ? "default" : "outline"}
              >
                <action.icon aria-hidden="true" className="size-4" />
                <span className="hidden md:inline">{action.label}</span>
              </Button>
            ))}
          </li>
        ))}
      </ul>
    </section>
  );
}
