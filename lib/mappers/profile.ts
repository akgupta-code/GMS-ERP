import "server-only";
import type { MyProfile } from "@/types/profile";

/** One row of `get_my_profile` and `set_my_profile`. The profile columns are named so the RPC returns no ambiguous name. */
export interface ProfileRow {
  profile_avatar_path: string | null;
  profile_display_name: string | null;
}

/** The caller's profile with the signed picture link the route resolved for it, and the account's email. */
export function toMyProfile(
  row: ProfileRow | undefined,
  avatarUrl: string | null,
  email: string | null
): MyProfile {
  return { avatarUrl, displayName: row?.profile_display_name ?? null, email };
}
