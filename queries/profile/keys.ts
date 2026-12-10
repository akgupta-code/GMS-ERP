/** The signed-in member's own profile. Keyed by the account, so a changed account never reads another's. */
export const profileKeys = {
  all: ["profile"] as const,
  me: (userId: string) => [...profileKeys.all, "me", userId] as const,
};
