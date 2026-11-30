"use client";

import type { ComponentProps } from "react";
import { Button } from "@/components/ui/button";

interface LoadingActionProps extends ComponentProps<typeof Button> {
  /** True while the action's data is still loading. */
  loading?: boolean;
}

/**
 * A stay-visible action whose data has not arrived: New, Add and Record scrap
 * keep their place and their label, but cannot open a form with empty options.
 */
export function LoadingAction({ disabled, loading = false, ...props }: LoadingActionProps) {
  return <Button aria-busy={loading || undefined} disabled={loading || disabled} {...props} />;
}
