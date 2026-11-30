/** Where a signed-in member lands: the blocks overview. */
export const SIGN_IN_DESTINATION_PATH = "/blocks";

/** The TOTP verification code: six digits. */
export const TOTP_CODE_PATTERN = /^\d{6}$/;

/** The resumed tab rechecks its session at most once a minute. */
export const SESSION_REVALIDATION_INTERVAL_MS = 60_000;
