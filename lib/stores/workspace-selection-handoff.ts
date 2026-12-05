import { create } from "zustand";
import type { WorkspaceSection } from "@/lib/shell/workspace";

interface SelectionHandoff {
  id: string;
  section: WorkspaceSection;
}

interface WorkspaceSelectionHandoffState {
  handoff: SelectionHandoff | null;
}

/** Not persisted: a handoff only bridges a form route's leave and the list that mounts next. */
const useWorkspaceSelectionHandoff = create<WorkspaceSelectionHandoffState>(() => ({
  handoff: null,
}));

/** Records the row a form leaves selected, for the section's list to select when it mounts. */
export function handOffSelection(section: WorkspaceSection, id: string): void {
  useWorkspaceSelectionHandoff.setState({ handoff: { id, section } });
}

/** The handed-off row of this section, read once: a later read returns null. */
export function takeSelectionHandoff(section: WorkspaceSection): string | null {
  const { handoff } = useWorkspaceSelectionHandoff.getState();
  if (handoff?.section !== section) return null;
  useWorkspaceSelectionHandoff.setState({ handoff: null });
  return handoff.id;
}
