"use client";

import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useFormRouteBack } from "@/hooks/use-form-route-back";
import { useWorkspaceReturn } from "@/hooks/use-workspace-navigation";
import type { WorkspaceSection } from "@/lib/shell/workspace";
import { handOffSelection } from "@/lib/stores/workspace-selection-handoff";
import {
  forgetEntryPush,
  isPushedEntry,
  recordEntryPush,
  type WorkspaceReturn,
} from "@/lib/workspace-return";

interface FormRouteExitOptions {
  /** The page the route's `from` names, or undefined when it names none. */
  from?: string;
  /** Whether a visit with no in-app push arms the back guard. A picker that shows over a list does. */
  guard?: boolean;
  /** The section's list: the page a form returns to when it names none. */
  listPath: string;
  /** The route's query. A change re-arms the back guard, for a route that moves to another draft. */
  query: string;
  /** The section a saved row is handed to its list under. */
  section: WorkspaceSection;
}

export interface FormRouteExit {
  /** Replaces this route's entry with `href`, as a route moving to another route state does. */
  advance: (href: string) => void;
  /** Runs `navigate` once the entry the back guard armed is gone, so no duplicate page is left. */
  leaveBack: (navigate: () => void) => void;
  /** Leaves for `target`, handing `selectedId` to the list when `target` is the section list. */
  leaveTo: (target: WorkspaceReturn, selectedId?: string | null) => void;
  /** Silently replaces the route with the section list (a refused or missing record). */
  refuse: () => void;
  /** Where the route returns: `from`, or the section list. */
  returnTo: WorkspaceReturn;
}

/**
 * The exit half of a route-based form or picker: where it returns, how a leave removes the entry
 * the back guard armed, and the replace that a refusal uses. A visit reached by an in-app push
 * returns by going back; a direct visit (a refresh or a shared link) returns by replacing.
 */
export function useFormRouteExit({
  from,
  guard = true,
  listPath,
  query,
  section,
}: FormRouteExitOptions): FormRouteExit {
  const router = useRouter();
  const pathname = usePathname();
  const leaveForm = useWorkspaceReturn();
  // Read once. A pushed entry is the in-app navigation that opened this route; consuming it keeps a
  // later link to the same address from matching it.
  const [wasPushed] = useState(() => isPushedEntry(pathname, query));
  useEffect(() => {
    forgetEntryPush();
  }, []);
  const returnTo = useMemo<WorkspaceReturn>(
    () => ({ href: from ?? listPath, previous: wasPushed }),
    [from, listPath, wasPushed]
  );
  const replaceWithList = useCallback(
    () => router.replace(listPath, { scroll: false }),
    [listPath, router]
  );
  // A route opened without an in-app push has no list entry under it, so Back returns to the list
  // instead of leaving the app. Every exit goes through `leaveBack`, which removes that entry first.
  const { leave: leaveBack } = useFormRouteBack(guard && !wasPushed, replaceWithList, query);
  const leaveTo = useCallback(
    (target: WorkspaceReturn, selectedId?: string | null) => {
      leaveBack(() => {
        if (target.href === listPath && selectedId) handOffSelection(section, selectedId);
        leaveForm(target);
      });
    },
    [leaveBack, leaveForm, listPath, section]
  );
  const advance = useCallback(
    (href: string) => {
      if (wasPushed) recordEntryPush(href);
      leaveBack(() => router.replace(href, { scroll: false }));
    },
    [leaveBack, router, wasPushed]
  );
  const refuse = useCallback(() => leaveBack(replaceWithList), [leaveBack, replaceWithList]);
  return { advance, leaveBack, leaveTo, refuse, returnTo };
}
