"use client";

import { useCallback } from "react";
import { useDaybookReopenConfirm } from "@/components/providers/daybook-reopen-provider";
import { toast } from "@/components/ui/toast";

interface DaybookDoneEntry {
  code: string;
  id: string;
}

/**
 * The confirmation after an entry is marked done: "<code> done" with an Undo. Undo changes this same
 * toast in place: a spinner with no action while the entry reopens, then the toast closes once the lists
 * hold the entry again. A failure turns the same toast into the error.
 */
export function useDaybookDoneToast(): (entry: DaybookDoneEntry, version: number) => void {
  const { undoDone } = useDaybookReopenConfirm();

  return useCallback(
    (entry, version) => {
      // A stable id: the toast is updated through the manager, never replaced by a new one.
      const id = `daybook-done-${entry.id}`;
      const undo = () => {
        toast.update(id, { actionProps: undefined, title: "Undoing…", type: "loading" });
        undoDone({ code: entry.code, id: entry.id, version }).then(
          () => toast.close(id),
          (failure: Error) => toast.update(id, { title: failure.message, type: "error" })
        );
      };
      toast.add({
        actionProps: { children: "Undo", onClick: undo },
        id,
        title: `${entry.code} done`,
        type: "success",
      });
    },
    [undoDone]
  );
}
