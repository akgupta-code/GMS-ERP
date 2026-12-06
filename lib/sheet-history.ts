const SHEET_HISTORY_KEY = "graniteSheetStack";

export interface SheetHistoryEnvironment {
  addEventListener: (type: "popstate", listener: () => void) => void;
  history: Pick<History, "back" | "pushState" | "replaceState" | "state">;
  location: Pick<Location, "href">;
  removeEventListener: (type: "popstate", listener: () => void) => void;
}

interface SheetEntry {
  closed: boolean;
  id: string;
  onBack: () => void;
  /** The owner supplied `url`, so the entry is pushed under it rather than the page it opened on. */
  pinned: boolean;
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

/** What `SheetHistory.open` hands back: removes the entry, or moves it to another address in place. */
export interface SheetRegistration {
  release: () => void;
  setUrl: (url: string) => void;
}

/** Owns same-URL sheet and form entries; never intercepts ordinary page navigation. */
export class SheetHistory {
  private readonly environment: SheetHistoryEnvironment;
  private readonly entries = new Map<string, SheetEntry>();
  /**
   * The open entries on the current history item, bottom to top. Pushes and closes use this, not
   * `history.state`, which other writers replace. Popstate resets it from the state it lands on.
   */
  private stackIds: string[] = [];
  private listening: boolean;
  private nextId = 0;
  private pendingBack: boolean;
  private readonly pendingActions: Array<() => void> = [];

  constructor(environment: SheetHistoryEnvironment) {
    this.environment = environment;
    this.listening = false;
    this.pendingBack = false;
  }

  /**
   * `url` is the address the sheet's entry is pushed under, for a sheet whose page writes its own
   * `entry=` parameter. Without it the entry takes the address the sheet opened on.
   */
  open(onBack: () => void, url?: string): SheetRegistration {
    this.nextId += 1;
    const entry: SheetEntry = {
      closed: false,
      // Works on HTTP LAN addresses too, where crypto.randomUUID is unavailable.
      id: `sheet-${Date.now()}-${this.nextId}`,
      onBack,
      pinned: url !== undefined,
      registered: false,
      url: this.addressOf(url ?? this.environment.location.href),
    };
    this.entries.set(entry.id, entry);
    if (!this.listening) {
      this.environment.addEventListener("popstate", this.handlePopState);
      this.listening = true;
    }
    if (!this.pendingBack) {
      this.push(entry);
    }
    return {
      release: () => this.close(entry),
      setUrl: (next) => this.setEntryUrl(entry, next),
    };
  }

  /**
   * An address as `pathname + search + hash`. A pinned entry is given a relative URL, while
   * `location.href` is absolute, so every comparison goes through here.
   */
  private addressOf(url: string): string {
    const parsed = new URL(url, this.environment.location.href);
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  }

  private currentAddress(): string {
    return this.addressOf(this.environment.location.href);
  }

  /**
   * Moves an open entry to `url`. When it is the top entry, its own history item takes the address
   * in place: no entry is released or pushed, so Back still pops exactly one item.
   */
  private setEntryUrl(entry: SheetEntry, url: string): void {
    const next = this.addressOf(url);
    if (entry.closed || next === entry.url) {
      return;
    }
    if (entry.registered && this.stackIds.at(-1) === entry.id) {
      this.environment.history.replaceState(this.environment.history.state, "", next);
    }
    entry.url = next;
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

  /**
   * Replaces the current URL without adding an entry, keeping the stack in the state. Sheets opened
   * on this URL follow it, so closing one still pops its entry instead of reading the change as a
   * page change and leaving the entry behind.
   */
  replaceUrl(url: string): void {
    const current = this.currentAddress();
    for (const entry of this.entries.values()) {
      if (entry.url === current) {
        entry.url = this.addressOf(url);
      }
    }
    this.environment.history.replaceState(this.environment.history.state, "", url);
  }

  private push(entry: SheetEntry): void {
    const state: unknown = this.environment.history.state;
    const stack = [...this.stackIds, entry.id];
    this.environment.history.pushState(
      { ...(isHistoryRecord(state) ? state : {}), [SHEET_HISTORY_KEY]: stack },
      "",
      entry.url
    );
    this.stackIds = stack;
    entry.registered = true;
  }

  private close(entry: SheetEntry): void {
    if (entry.closed) {
      return;
    }
    entry.closed = true;
    if (
      !(entry.registered && this.stackIds.includes(entry.id)) ||
      entry.url !== this.currentAddress()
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
    const topId = this.stackIds.at(-1);
    const entry = topId ? this.entries.get(topId) : undefined;
    if (entry?.closed && entry.url === this.currentAddress()) {
      // back() is asynchronous. Queue new sheets until this popstate completes.
      this.pendingBack = true;
      this.environment.history.back();
    }
  }

  /**
   * Whether a popped-to state has left this entry: its page changed, or its entry is no longer on the
   * stack. A pinned entry still waiting to be pushed takes the page it lands on, not the page the back
   * navigation left: the sheet it replaces was popped, and this one is about to open.
   */
  private isLeft(entry: SheetEntry, stack: string[]): boolean {
    const waitingPinned = entry.pinned && !entry.registered;
    const changedPage = !waitingPinned && entry.url !== this.currentAddress();
    return changedPage || (entry.registered && !stack.includes(entry.id));
  }

  private readonly handlePopState = (): void => {
    this.pendingBack = false;
    const stack = getSheetStack(this.environment.history.state);
    this.stackIds = [...stack];
    const callbacks: Array<() => void> = [];
    for (const entry of this.entries.values()) {
      if (this.isLeft(entry, stack)) {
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
