import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { AppWorkspaceProvider } from "@/components/providers/app-workspace-provider";
import { RoleProvider } from "@/components/providers/role-provider";
import { SessionUserProvider } from "@/components/providers/session-user-provider";
import { WorkspaceFrame } from "@/components/shell/workspace-frame";
import { getMembershipSession } from "@/lib/auth/require-membership";

interface SettingsLayoutProps {
  children: ReactNode;
}

export default async function SettingsLayout({ children }: SettingsLayoutProps) {
  const session = await getMembershipSession();
  if (!session) redirect("/login");

  // Enrollment must remain accessible before an admin reaches AAL2, without loading workspace data.
  if (session.requiresMfa && !session.aal2) return children;

  return (
    <RoleProvider role={session.role}>
      <SessionUserProvider userId={session.userId}>
        <AppWorkspaceProvider key={session.userId} userId={session.userId}>
          <WorkspaceFrame>{children}</WorkspaceFrame>
        </AppWorkspaceProvider>
      </SessionUserProvider>
    </RoleProvider>
  );
}
