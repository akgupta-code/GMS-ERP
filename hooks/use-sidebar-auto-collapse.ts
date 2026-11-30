import { useEffect, useState } from "react";
import { useMediaQuery } from "@/hooks/use-media-query";

/** Below this width the desktop sidebar collapses to its icon rail on load. */
const AUTO_COLLAPSE_MAX_WIDTH = 1199;

/**
 * Controlled sidebar `open` state that starts collapsed on narrow desktops.
 * Re-applies on every breakpoint crossing so a resize resets the default, while
 * the toggle and Cmd+B keep full control in between.
 */
export function useSidebarAutoCollapse() {
  const isNarrowViewport = useMediaQuery(`(max-width: ${AUTO_COLLAPSE_MAX_WIDTH}px)`);
  const [open, setOpen] = useState(true);

  useEffect(() => {
    setOpen(!isNarrowViewport);
  }, [isNarrowViewport]);

  return { open, setOpen };
}
