/** Shown when a write's outcome is unknown: the request may not have reached the server. */
const DAYBOOK_UNKNOWN_SAVE_MESSAGE = "This could not be saved. Check the connection and try again.";

/** The error a failed write reports when the server gave no refusal to show. */
export function unknownSaveOutcome(): Error {
  return new Error(DAYBOOK_UNKNOWN_SAVE_MESSAGE);
}
