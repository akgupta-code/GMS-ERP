/**
 * How long an edit route reuses the row read its Actions menu started. A save still sends the
 * version that read returned, and the server refuses a version that moved, so the window only skips
 * a second round trip for an edit opened from the menu.
 */
export const EDIT_READ_STALE_TIME_MS = 15_000;
