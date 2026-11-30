// Stored inside a quarry master record's `values` map, so these keys are part of
// the persisted snapshot contract. Keep them stable; missing keys mean legacy numbering.
export const QUARRY_OPENING_BLOCK_NUMBER_KEY = "openingBlockNumber";
export const QUARRY_OPENING_BLOCK_YEAR_KEY = "openingBlockYear";

export const DEFAULT_OPENING_BLOCK_NUMBER = 1;

// Block codes store a two-digit year. Restricting the configured full year to this
// century keeps that two-digit code unambiguous.
export const MIN_OPENING_BLOCK_YEAR = 2000;
export const MAX_OPENING_BLOCK_YEAR = 2099;
