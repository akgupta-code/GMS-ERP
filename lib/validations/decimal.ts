/**
 * The shared form validates measurements with a number input, so the server accepts the same
 * numeric literals (including a negative value, which the database reports with the form's
 * positivity message) and keeps the exact decimal text.
 */
export const DIMENSION_PATTERN = /^-?([0-9]+(\.[0-9]*)?|\.[0-9]+)([eE][+-]?[0-9]{1,3})?$/;

/** Caps the decimal text before the pattern reports a malformed value. */
export const MAX_DECIMAL_LENGTH = 640;
