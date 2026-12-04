"use client";

import { useCallback } from "react";
import { useDaybookReopenConfirm } from "@/components/providers/daybook-reopen-provider";
import { toast } from "@/components/ui/toast";

interface DaybookDoneEntry {
  code: string;
  id: string;
}

/**
 * The confirmation after an entry is marked done: "<code> done" with an Undo. The Undo reopens the
 * entry at once, at the version the Done returned.
 */
export function useDaybookDoneToast(): (entry: DaybookDoneEntry, version: number) => void {
  const { undoDone } = useDaybookReopenConfirm();

  return useCallback(
    (entry, version) => {
      toast.add({
        actionProps: {
          children: "Undo",
          onClick: () => undoDone({ code: entry.code, id: entry.id, version }),
        },
        title: `${entry.code} done`,
        type: "success",
      });
    },
    [undoDone]
  );
}
