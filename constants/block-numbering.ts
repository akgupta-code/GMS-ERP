// Stored inside a quarry master record's `values` map, so this key is part of the persisted
// snapshot contract. Keep it stable; a missing key means no starting block number.
export const QUARRY_OPENING_BLOCK_NUMBER_KEY = "openingBlockNumber";

export const DEFAULT_OPENING_BLOCK_NUMBER = 1;
