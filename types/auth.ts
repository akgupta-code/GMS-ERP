export interface TeamInvite {
  created_at: string;
  created_by_email: string | null;
  created_by_me: boolean;
  creator_active: boolean;
  expires_at: string | null;
  id: string;
  role: "admin" | "employee";
  token: string | null;
}

export interface TeamMember {
  createdAt: string;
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
