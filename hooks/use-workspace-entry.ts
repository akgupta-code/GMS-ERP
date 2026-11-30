"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "@/components/ui/toast";
import { WORKSPACE_ENTRY_KEYS } from "@/constants/workspace-navigation";
import { type WorkspaceEntry, workspaceEntrySchema } from "@/lib/validations/workspace-entry";

interface WorkspaceEntryHandoff {
  /** Drops the entry, falling back to the workspace's own view. */
  dismiss: () => void;
  /** The entry the route opened with, reported until the workspace applies or abandons it. */
  entry: WorkspaceEntry | null;
}

/** The entry these search params name, or null when they name none or name one this build rejects. */
function readEntry(search: URLSearchParams): WorkspaceEntry | null {
  if (!search.has("action")) return null;
  const parsed = workspaceEntrySchema.safeParse(Object.fromEntries(search));
  return parsed.success ? parsed.data : null;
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
  const [entry, setEntry] = useState<WorkspaceEntry | null>(() =>
    readEntry(new URLSearchParams(query))
  );
  const dismiss = useCallback(() => setEntry(null), []);
  useEffect(() => {
    const search = new URLSearchParams(query);
    if (!search.has("action")) {
      handled.current = null;
      return;
    }
    if (handled.current === query) return;
    handled.current = query;
    const next = readEntry(search);
    for (const key of WORKSPACE_ENTRY_KEYS) search.delete(key);
    const remaining = search.toString();
    // Consume the handoff before a form/sheet registers its canonical same-URL
    // history entry. Native replaceState integrates with Next's navigation hooks.
    window.history.replaceState(null, "", remaining ? `${pathname}?${remaining}` : pathname);
    if (next) setEntry(next);
    else toast.add({ title: "This workspace link is invalid.", type: "error" });
  }, [pathname, query]);
  return { dismiss, entry };
}
