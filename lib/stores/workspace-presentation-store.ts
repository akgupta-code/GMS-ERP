"use client";

import { create } from "zustand";
import type { RecordView } from "@/lib/factory/data";

interface WorkspacePresentationState {
  clear: (owner: string) => void;
  owner: string | null;
  pathname: string | null;
  setPresentation: (owner: string, pathname: string, view: RecordView) => void;
  view: RecordView;
}

// Only frame presentation is shared. Editors, selections and overlays stay in their route.
export const useWorkspacePresentationStore = create<WorkspacePresentationState>((set) => ({
  clear: (owner) =>
    set((state) =>
      state.owner === owner ? { owner: null, pathname: null, view: "table" } : state
    ),
  owner: null,
  pathname: null,
  setPresentation: (owner, pathname, view) => set({ owner, pathname, view }),
  view: "table",
}));
