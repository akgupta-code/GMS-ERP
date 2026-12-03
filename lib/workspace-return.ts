/**
 * Where a form opened by a workspace entry returns when it saves, closes or is left by the back
 * gesture. `previous` says the page is the entry before this one in history, so going back lands
 * there; otherwise the form replaces its own entry with the page, leaving no form entry behind.
 */
export interface WorkspaceReturn {
  href: string;
  previous: boolean;
}

/** The last in-app push to an entry. The page that pushes sets it; the entry's page reads it once. */
let pushedEntry: string | null = null;

/** Records an in-app push, made from the page the entry will return to. */
export function recordEntryPush(href: string): void {
  pushedEntry = href;
}

/**
 * Whether the rendered route is the entry the last in-app push opened. Takes the router's own
 * pathname and query, which are current at render time; `window.location` is not, because Next
 * writes the pushed URL in the commit after the new page has rendered. Reads only.
 */
export function isPushedEntry(pathname: string, search: string): boolean {
  if (pushedEntry === null) return false;
  const pushed = new URL(pushedEntry, "https://erp.invalid");
  return pushed.pathname === pathname && sameQuery(pushed.search, search);
}

/** Compares two query strings by their decoded parameters, ignoring order and encoding. */
function sameQuery(left: string, right: string): boolean {
  const normalise = (query: string) => {
    const params = new URLSearchParams(query);
    params.sort();
    return params.toString();
  };
  return normalise(left) === normalise(right);
}

/** Drops the push once its entry has been consumed, so a later URL cannot match it. */
export function forgetEntryPush(): void {
  pushedEntry = null;
}

interface WorkspaceNavigation {
  back: () => void;
  replace: (href: string) => void;
}

/** Leaves a form for its origin: back in history when the origin is the previous entry, else a replace. */
export function leaveToOrigin(returnTo: WorkspaceReturn, navigation: WorkspaceNavigation): void {
  if (returnTo.previous) navigation.back();
  else navigation.replace(returnTo.href);
}
