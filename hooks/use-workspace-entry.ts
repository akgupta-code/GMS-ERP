"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "@/components/ui/toast";
import { WORKSPACE_ENTRY_KEYS } from "@/constants/workspace-navigation";
import { type WorkspaceEntry, workspaceEntrySchema } from "@/lib/validations/workspace-entry";
import { forgetEntryPush, isPushedEntry, type WorkspaceReturn } from "@/lib/workspace-return";

interface WorkspaceEntryHandoff {
  /** Drops the entry, falling back to the workspace's own view. */
  dismiss: () => void;
  /** The entry the route opened with, reported until the workspace applies or abandons it. */
  entry: WorkspaceEntry | null;
  /** The page the entry came from. It outlasts the entry, so the form can return there when it ends. */
  returnTo: WorkspaceReturn | null;
}

interface EntryHandoff {
  entry: WorkspaceEntry | null;
  returnTo: WorkspaceReturn | null;
}

/** The entry these search params name, or null when they name none or name one this build rejects. */
function readEntry(search: URLSearchParams): WorkspaceEntry | null {
  if (!search.has("action")) return null;
  const parsed = workspaceEntrySchema.safeParse(Object.fromEntries(search));
  return parsed.success ? parsed.data : null;
}

/**
 * The entry and its return page. `pathname` and `search` are the router's current route, so this is
 * correct on the first render, before Next has written the entry's URL into `window.location`.
 */
function readHandoff(search: URLSearchParams, pathname: string): EntryHandoff {
  const entry = readEntry(search);
  const from = entry?.from;
  return {
    entry,
    returnTo:
      from === undefined
        ? null
        : { href: from, previous: isPushedEntry(pathname, search.toString()) },
  };
}

/**
 * The workspace entry the route opened with (`?action=…`), read from the URL before the first paint
 * so a workspace can stand in for its table with the form the entry opens. The handoff is consumed
 * and validated once; the caller applies the entry once its records are ready and dismisses it.
 */
export function useWorkspaceEntry(): WorkspaceEntryHandoff {
  const params = useSearchParams();
  const pathname = usePathname();
  const query = params.toString();
  const handled = useRef<string | null>(null);
  // Read during render, not in an effect: the workspace's apply effect runs in this same commit and
  // must already see the return target. Reading is idempotent, so Strict Mode's second render is safe.
  const [handoff, setHandoff] = useState<EntryHandoff>(() =>
    readHandoff(new URLSearchParams(query), pathname)
  );
  const dismiss = useCallback(() => setHandoff((current) => ({ ...current, entry: null })), []);
  useEffect(() => {
    const search = new URLSearchParams(query);
    if (!search.has("action")) {
      handled.current = null;
      return;
    }
    if (handled.current === query) return;
    handled.current = query;
    const next = readHandoff(search, pathname);
    forgetEntryPush();
    for (const key of WORKSPACE_ENTRY_KEYS) search.delete(key);
    const remaining = search.toString();
    // Consume the handoff before a form/sheet registers its canonical same-URL
    // history entry. Native replaceState integrates with Next's navigation hooks.
    window.history.replaceState(null, "", remaining ? `${pathname}?${remaining}` : pathname);
    setHandoff(next);
    if (!next.entry) toast.add({ title: "This workspace link is invalid.", type: "error" });
  }, [pathname, query]);
  return { dismiss, entry: handoff.entry, returnTo: handoff.returnTo };
}
