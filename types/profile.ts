/** The signed-in member's own display name and profile picture, as `GET` and `PUT /api/profile` return them. */
export interface MyProfile {
  /** A signed link for the picture, valid for an hour; `null` when there is no picture or it cannot be signed. */
  avatarUrl: string | null;
  /** `null` when the member has not set a name, so the email part before `@` is shown instead. */
  displayName: string | null;
  /** The account's email. The name falls back to its part before `@`; `null` only if the session has none. */
  email: string | null;
}
