"use client";

import { BlocksWorkspace } from "@/components/workspaces/blocks/blocks-workspace";
import { BLOCK_RECORD_LINKS, BLOCKS_RECEIVED_PATH } from "@/constants/erp-navigation";

/**
 * The root page's client boundary. `recordLinks` carries icon components, so it is passed
 * here rather than from the server page.
 */
export function BlocksOverviewPage() {
  return <BlocksWorkspace receivingPath={BLOCKS_RECEIVED_PATH} recordLinks={BLOCK_RECORD_LINKS} />;
}
