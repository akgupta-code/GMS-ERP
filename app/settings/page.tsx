import { redirect } from "next/navigation";
import { SettingsView } from "@/app/settings/components/settings-view";
import { getMembershipSession } from "@/lib/auth/require-membership";

export default async function SettingsPage() {
  const session = await getMembershipSession();
  if (!session) redirect("/login");
  if (session.requiresMfa && !session.aal2) {
    redirect(session.role === "admin" && !session.hasTotp ? "/settings/security" : "/login");
  }

  return (
    <div className="erp-workspace-scroll min-h-0 flex-1 overflow-y-auto bg-background dark:bg-muted/40">
      <div className="erp-workspace-content mx-auto flex min-h-full w-full flex-col gap-4 p-5 sm:p-6 lg:p-8">
        <h1 className="font-heading font-semibold text-3xl tracking-tight">Settings</h1>
        <SettingsView
          currentUserId={session.userId}
          email={session.email}
          hasTotp={session.hasTotp}
          role={session.role}
        />
      </div>
    </div>
  );
}
