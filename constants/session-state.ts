/** The browser-session storage item, one per signed-in user, cleared on sign-out. */
export const SESSION_STATE_STORAGE_KEY = "granite:session-state";
export const SESSION_STATE_STORAGE_VERSION = 1;

/** The in-page choices the session keeps. Table sorts are keyed by table id instead. */
export const SESSION_STATE_KEYS = {
  blocksPeriod: "blocks.period",
  contractorsHistory: "contractors.history",
  contractorsMonth: "contractors.month",
  contractorsTab: "contractors.tab",
  inviteExpiredOpen: "invites.expiredOpen",
  processingRecentRange: "processing.recentRange",
  settingsTab: "settings.tab",
  traceBlock: "trace.block",
  traceLot: "trace.lot",
  traceMode: "trace.mode",
  traceQuarry: "trace.quarry",
  traceStage: "trace.stage",
  traceTrail: "trace.trail",
} as const;
