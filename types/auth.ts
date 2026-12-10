export interface TeamInvite {
  created_at: string;
  /** A signed link for the creator's profile picture; `null` when there is none. */
  created_by_avatar_url: string | null;
  /** The creator's own display name; `null` when they have not set one. */
  created_by_display_name: string | null;
  created_by_email: string | null;
  created_by_me: boolean;
  creator_active: boolean;
  expires_at: string | null;
  id: string;
  role: "admin" | "employee";
  token: string | null;
}

export interface TeamMember {
  /** A signed link for the member's profile picture; `null` when there is none. */
  avatarUrl: string | null;
  createdAt: string;
  /** The member's own display name; `null` when they have not set one. */
  displayName: string | null;
  email: string;
  role: "admin" | "employee";
  status: "active" | "suspended";
  updatedAt: string;
  userId: string;
}

export interface AccessSettings {
  employees: TeamMember[];
  invites: TeamInvite[];
}

export interface CreatedInvite {
  invite: Pick<TeamInvite, "expires_at" | "id">;
  token: string;
}
