"use client";

import { useEffect } from "react";

export function NumberInputWheelGuard() {
  useEffect(() => {
    const blurFocusedNumberInput = () => {
      const { activeElement } = document;
      if (activeElement instanceof HTMLInputElement && activeElement.type === "number") {
        activeElement.blur();
      }
    };

    document.addEventListener("wheel", blurFocusedNumberInput, { capture: true, passive: true });
    return () => document.removeEventListener("wheel", blurFocusedNumberInput, true);
  }, []);

  return null;
}
