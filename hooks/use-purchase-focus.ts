"use client";

import { type MouseEvent, useCallback, useEffect, useState } from "react";

interface PurchaseFocus {
  groupId: string;
  scopeKey: string;
}

export function usePurchaseFocus(scopeKey: string) {
  const [focus, setFocus] = useState<PurchaseFocus | null>(null);
  const focusedPurchaseId = focus?.scopeKey === scopeKey ? focus.groupId : null;
  const clearPurchaseFocus = useCallback(() => setFocus(null), []);
  const togglePurchaseFocus = useCallback(
    (event: MouseEvent<HTMLButtonElement>) => {
      const groupId = event.currentTarget.dataset.purchase;
      if (!groupId) {
        return;
      }
      setFocus((current) =>
        current?.scopeKey === scopeKey && current.groupId === groupId ? null : { groupId, scopeKey }
      );
    },
    [scopeKey]
  );

  useEffect(() => {
    if (focusedPurchaseId === null) {
      return;
    }
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !event.defaultPrevented) {
        clearPurchaseFocus();
      }
    };
    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [focusedPurchaseId, clearPurchaseFocus]);

  return { clearPurchaseFocus, focusedPurchaseId, togglePurchaseFocus };
}
