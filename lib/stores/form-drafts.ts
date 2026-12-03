import { create } from "zustand";
import {
  BACKEND_FORM_DRAFT_STORAGE_KEY,
  FORM_DRAFT_STORAGE_VERSION,
} from "@/constants/form-drafts";
import { draftForStorage } from "@/lib/lot-images/draft";
import { getUserStorageKey } from "@/lib/stores/user-storage";
import { type FormDraftEntry, formDraftStorageSchema } from "@/lib/validations/form-drafts";

interface FormDraftState {
  entries: FormDraftEntry[];
  hasHydrated: boolean;
  pendingIds: string[];
  storageError: "invalid" | "unavailable" | null;
}

export const useFormDrafts = create<FormDraftState>(() => ({
  entries: [],
  hasHydrated: false,
  pendingIds: [],
  storageError: null,
}));

function readStoredDrafts(): FormDraftEntry[] {
  const stored = window.localStorage.getItem(getUserStorageKey(BACKEND_FORM_DRAFT_STORAGE_KEY));
  if (stored === null) return [];
  const parsed = formDraftStorageSchema.safeParse(JSON.parse(stored));
  if (!parsed.success) throw new Error("Invalid saved drafts");
  return latestModuleDrafts(parsed.data.entries);
}

function latestModuleDrafts(entries: FormDraftEntry[]): FormDraftEntry[] {
  const seen = new Set<string>();
  return [...entries]
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .filter((entry) => {
      const key = `${entry.role}:${entry.section}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

function sameDraftModule(first: FormDraftEntry, second: FormDraftEntry): boolean {
  return first.role === second.role && first.section === second.section;
}

function restoreDrafts() {
  try {
    useFormDrafts.setState({
      entries: mergePendingDrafts(readStoredDrafts()),
      storageError: useFormDrafts.getState().pendingIds.length > 0 ? "unavailable" : null,
    });
  } catch (cause) {
    const invalid =
      cause instanceof SyntaxError ||
      (cause instanceof Error && cause.message === "Invalid saved drafts");
    useFormDrafts.setState({ storageError: invalid ? "invalid" : "unavailable" });
  }
}

function mergePendingDrafts(stored: FormDraftEntry[]): FormDraftEntry[] {
  const { entries, pendingIds } = useFormDrafts.getState();
  const pending = new Set(pendingIds);
  return latestModuleDrafts([
    ...entries.filter((entry) => pending.has(entry.id)),
    ...stored.filter((entry) => !pending.has(entry.id)),
  ]);
}

export function initializeFormDraftPersistence() {
  if (typeof window === "undefined") return;
  if (useFormDrafts.getState().hasHydrated) return;
  restoreDrafts();
  if (!useFormDrafts.getState().storageError) retryFormDraftPersistence();
  useFormDrafts.setState({ hasHydrated: true });
  if (!draftPersistenceListenersInstalled) {
    window.addEventListener("storage", (event) => {
      if (event.key === getUserStorageKey(BACKEND_FORM_DRAFT_STORAGE_KEY) || event.key === null) {
        restoreDrafts();
      }
    });
    window.addEventListener("beforeunload", (event) => {
      if (!useFormDrafts.getState().pendingIds.length) return;
      if (!retryFormDraftPersistence()) event.preventDefault();
    });
    draftPersistenceListenersInstalled = true;
  }
}

let draftPersistenceListenersInstalled = false;

export function resetFormDraftStoreForUser() {
  useFormDrafts.setState({ entries: [], hasHydrated: false, pendingIds: [], storageError: null });
}

function updateStoredDrafts(update: (entries: FormDraftEntry[]) => FormDraftEntry[]): boolean {
  const state = useFormDrafts.getState();
  if (state.storageError === "invalid") return false;
  try {
    // Merge against the latest stored collection so another tab's drafts survive.
    const entries = latestModuleDrafts(update(mergePendingDrafts(readStoredDrafts())));
    window.localStorage.setItem(
      getUserStorageKey(BACKEND_FORM_DRAFT_STORAGE_KEY),
      JSON.stringify({ entries, version: FORM_DRAFT_STORAGE_VERSION })
    );
    useFormDrafts.setState({ entries, pendingIds: [], storageError: null });
    return true;
  } catch (cause) {
    const invalid =
      cause instanceof SyntaxError ||
      (cause instanceof Error && cause.message === "Invalid saved drafts");
    useFormDrafts.setState({ storageError: invalid ? "invalid" : "unavailable" });
    return false;
  }
}

export function saveFormDraft(entry: FormDraftEntry): boolean {
  const stored = { ...entry, draft: draftForStorage(entry.draft) };
  const update = (entries: FormDraftEntry[]) => [
    stored,
    ...entries.filter((item) => item.id !== entry.id && !sameDraftModule(item, entry)),
  ];
  if (updateStoredDrafts(update)) return true;
  // Recovery within this session remains possible even when browser storage fails.
  useFormDrafts.setState((state) => {
    const entries = update(state.entries);
    const ids = new Set(entries.map((item) => item.id));
    return {
      entries,
      pendingIds: [...new Set([...state.pendingIds.filter((id) => ids.has(id)), entry.id])],
    };
  });
  return false;
}

export function discardFormDraft(id: string): boolean {
  if (!useFormDrafts.getState().entries.some((entry) => entry.id === id)) return true;
  return updateStoredDrafts((entries) => entries.filter((entry) => entry.id !== id));
}

export function retryFormDraftPersistence(): boolean {
  useFormDrafts.setState({ storageError: null });
  return updateStoredDrafts((entries) => entries);
}
