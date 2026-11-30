import { redirect } from "next/navigation";
import { MfaSettingsForm } from "@/components/forms/mfa-settings-form";
import { getMembershipSession } from "@/lib/auth/require-membership";

export default async function SecuritySettingsPage() {
  const session = await getMembershipSession();
  if (!session) redirect("/login");
  if (session.hasTotp && !session.aal2) redirect("/login");
  return (
    <main
      className="mx-auto flex min-h-0 w-full max-w-xl flex-1 items-center overflow-y-auto px-6 py-12"
      data-auth-screen
    >
      <MfaSettingsForm hasTotp={session.hasTotp} role={session.role} />
    </main>
  );
}
