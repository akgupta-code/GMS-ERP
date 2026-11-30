"use client";

import { type SetStateAction, useCallback, useContext, useRef, useState } from "react";
import { FormDraftContext } from "@/components/providers/form-draft-provider";
import type { FactoryDraft } from "@/lib/factory/factory-operations";

export function useFormDraftState(initialize: () => FactoryDraft) {
  const recovery = useContext(FormDraftContext);
  const [draft, setState] = useState(() => recovery?.initialDraft ?? initialize());
  const current = useRef(draft);
  const save = recovery?.save;
  const setDraft = useCallback(
    (action: SetStateAction<FactoryDraft>) => {
      const next = typeof action === "function" ? action(current.current) : action;
      if (JSON.stringify(next) === JSON.stringify(current.current)) return;
      current.current = next;
      setState(next);
      // Write during the interaction, not a debounce or unmount, so the last edit survives navigation.
      save?.(next);
    },
    [save]
  );
  const complete = useCallback(() => recovery?.complete(), [recovery]);
  return { complete, draft, draftId: recovery?.id, setDraft };
}
