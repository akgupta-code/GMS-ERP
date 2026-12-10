"use client";

import { PowerCostSheet } from "@/components/sheets/power-cost-sheet";
import { usePowerCostFlow } from "@/hooks/use-power-cost-flow";

interface PowerCostUpdateSheetProps {
  onClose: () => void;
  /** Called once the apply succeeds; the directory shows its toast and closes the sheet. */
  onSaved: () => void;
  open: boolean;
}

/**
 * The Power card's "Add" quick action. Nothing mounts while it is closed, so the directory reads no
 * power history on a visit; opening it loads the history into the form as it paints.
 */
export function PowerCostUpdateSheet({ onClose, onSaved, open }: PowerCostUpdateSheetProps) {
  if (!open) {
    return null;
  }
  return <PowerCostUpdateSheetLive onClose={onClose} onSaved={onSaved} />;
}

function PowerCostUpdateSheetLive({ onClose, onSaved }: Omit<PowerCostUpdateSheetProps, "open">) {
  const flow = usePowerCostFlow();
  return (
    <PowerCostSheet flow={flow} onClose={onClose} onSaved={onSaved} open seed={{ mode: "add" }} />
  );
}
