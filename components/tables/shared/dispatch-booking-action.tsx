import { TruckIcon } from "lucide-react";
import { useCallback } from "react";
import { Button } from "@/components/ui/button";
import type { FactoryRecord } from "@/lib/factory/data";
import { formatFactoryCode } from "@/lib/factory/factory-codes";
import type { RecordRowDispatchState } from "@/types/record-rows";

interface DispatchBookingActionProps {
  /** The booking row's dispatch state, computed where the row was read. */
  dispatch: RecordRowDispatchState;
  onDispatch: (record: FactoryRecord) => void;
  record: FactoryRecord;
}

export function DispatchBookingAction({
  dispatch,
  onDispatch,
  record,
}: DispatchBookingActionProps) {
  const startDispatch = useCallback(() => onDispatch(record), [onDispatch, record]);
  if (!dispatch.visible) return null;
  return (
    <Button
      aria-label={`Dispatch ${formatFactoryCode(record.id)}`}
      disabled={!dispatch.canDispatch}
      onClick={startDispatch}
      size="sm"
      type="button"
    >
      <TruckIcon data-icon="inline-start" />
      Dispatch
    </Button>
  );
}
