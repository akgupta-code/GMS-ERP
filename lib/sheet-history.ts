const SHEET_HISTORY_KEY = "graniteSheetStack";

export interface SheetHistoryEnvironment {
  addEventListener: (type: "popstate", listener: () => void) => void;
  history: Pick<History, "back" | "pushState" | "state">;
  location: Pick<Location, "href">;
  removeEventListener: (type: "popstate", listener: () => void) => void;
}

interface SheetEntry {
  closed: boolean;
  id: string;
  onBack: () => void;
  registered: boolean;
  url: string;
}

function isHistoryRecord(state: unknown): state is Record<string, unknown> {
  return typeof state === "object" && state !== null && !Array.isArray(state);
}

function getSheetStack(state: unknown): string[] {
  if (!isHistoryRecord(state)) {
    return [];
  }
  const stack = state[SHEET_HISTORY_KEY];
  return Array.isArray(stack) ? stack.filter((id): id is string => typeof id === "string") : [];
}

/** Owns same-URL sheet and form entries; never intercepts ordinary page navigation. */
export class SheetHistory {
  private readonly environment: SheetHistoryEnvironment;
  private readonly entries = new Map<string, SheetEntry>();
  private listening: boolean;
  private nextId = 0;
  private pendingBack: boolean;
  private readonly pendingActions: Array<() => void> = [];

  constructor(environment: SheetHistoryEnvironment) {
    this.environment = environment;
    this.listening = false;
    this.pendingBack = false;
  }

  open(onBack: () => void): () => void {
    this.nextId += 1;
    const entry: SheetEntry = {
      closed: false,
      // Works on HTTP LAN addresses too, where crypto.randomUUID is unavailable.
      id: `sheet-${Date.now()}-${this.nextId}`,
      onBack,
      registered: false,
      url: this.environment.location.href,
    };
    this.entries.set(entry.id, entry);
    if (!this.listening) {
      this.environment.addEventListener("popstate", this.handlePopState);
      this.listening = true;
    }
    if (!this.pendingBack) {
      this.push(entry);
    }
    return () => this.close(entry);
  }

  afterPendingBack(onReady: () => void): void {
    if (this.pendingBack) {
      this.pendingActions.push(onReady);
    } else {
      onReady();
    }
  }

  closeForNavigation(onReady: () => void): void {
    // Route-owned overlays will unmount. Drain their same-page entries first,
    // without invoking onBack callbacks that may start another page navigation.
    for (const entry of this.entries.values()) {
      this.close(entry);
    }
    this.afterPendingBack(onReady);
  }

  private push(entry: SheetEntry): void {
    const state: unknown = this.environment.history.state;
    const stack = getSheetStack(state).filter((id) => this.entries.has(id));
    this.environment.history.pushState(
      { ...(isHistoryRecord(state) ? state : {}), [SHEET_HISTORY_KEY]: [...stack, entry.id] },
      "",
      entry.url
    );
    entry.registered = true;
  }

  private close(entry: SheetEntry): void {
    if (entry.closed) {
      return;
    }
    entry.closed = true;
    const stack = getSheetStack(this.environment.history.state);
    if (
      !(entry.registered && stack.includes(entry.id)) ||
      entry.url !== this.environment.location.href
    ) {
      this.entries.delete(entry.id);
    }
    this.removeClosedTopEntry();
    this.stopListeningIfIdle();
  }

  private removeClosedTopEntry(): void {
    if (this.pendingBack) {
      return;
    }
    const topId = getSheetStack(this.environment.history.state).at(-1);
    const entry = topId ? this.entries.get(topId) : undefined;
    if (entry?.closed && entry.url === this.environment.location.href) {
      // back() is asynchronous. Queue new sheets until this popstate completes.
      this.pendingBack = true;
      this.environment.history.back();
    }
  }

  private readonly handlePopState = (): void => {
    this.pendingBack = false;
    const stack = getSheetStack(this.environment.history.state);
    const callbacks: Array<() => void> = [];
    for (const entry of this.entries.values()) {
      const changedPage = entry.url !== this.environment.location.href;
      if (changedPage || (entry.registered && !stack.includes(entry.id))) {
        this.entries.delete(entry.id);
        if (!entry.closed) {
          entry.closed = true;
          callbacks.push(entry.onBack);
        }
      }
    }
    for (const callback of callbacks) {
      callback();
    }
    this.removeClosedTopEntry();
    if (!this.pendingBack) {
      for (const entry of this.entries.values()) {
        if (!(entry.closed || entry.registered)) {
          this.push(entry);
        }
      }
    }
    this.stopListeningIfIdle();
    if (!this.pendingBack) {
      const actions = this.pendingActions.splice(0);
      for (const action of actions) {
        action();
      }
    }
  };

  private stopListeningIfIdle(): void {
    if (this.listening && this.entries.size === 0 && !this.pendingBack) {
      this.environment.removeEventListener("popstate", this.handlePopState);
      this.listening = false;
    }
  }
}
