import { AVATAR_PALETTE } from "@/constants/avatar-palette";

const NOT_LETTER_OR_DIGIT = /[^\p{L}\p{N}]/gu;
const HASH_MULTIPLIER = 31;
const HASH_MODULUS = 2_147_483_647;

/** The first two letters or digits of the name, uppercased. Other characters are skipped. */
export function avatarInitials(name: string): string {
  return Array.from(name.replace(NOT_LETTER_OR_DIGIT, "")).slice(0, 2).join("").toUpperCase();
}

/** A polynomial hash of the trimmed, lowercased name, so one name always hashes to one number. */
function hashName(name: string): number {
  let hash = 0;
  for (const character of name.trim().toLowerCase()) {
    hash = (hash * HASH_MULTIPLIER + (character.codePointAt(0) ?? 0)) % HASH_MODULUS;
  }
  return hash;
}

/** The palette classes for a name. The same name gets the same colour on every screen and reload. */
export function avatarColorClass(name: string): string {
  return AVATAR_PALETTE[hashName(name) % AVATAR_PALETTE.length] ?? AVATAR_PALETTE[0];
}
