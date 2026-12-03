"use client";

import Link from "next/link";
import { type ComponentProps, type MouseEvent, useCallback } from "react";
import { useWorkspaceNavigation } from "@/hooks/use-workspace-navigation";

interface HomeLinkProps extends ComponentProps<"a"> {
  href: string;
}

/** A home link that routes plain left clicks through the workspace navigation; modified clicks stay native. */
export function HomeLink({ href, onClick, ...props }: HomeLinkProps) {
  const navigate = useWorkspaceNavigation();
  const handleClick = useCallback(
    (event: MouseEvent<HTMLAnchorElement>) => {
      onClick?.(event);
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      ) {
        return;
      }
      event.preventDefault();
      navigate(href);
    },
    [href, navigate, onClick]
  );
  return <Link {...props} href={href} onClick={handleClick} />;
}
