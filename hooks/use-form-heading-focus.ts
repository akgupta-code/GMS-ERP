"use client";

import { useEffect, useRef } from "react";

/**
 * Focuses a form's heading when the form opens (mounts), so keyboard and screen reader
 * users land inside the form instead of on `body`.
 */
export function useFormHeadingFocus(enabled = true) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (enabled) headingRef.current?.focus();
  }, [enabled]);
  return headingRef;
}
