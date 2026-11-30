import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PasswordUpdateForm } from "@/components/forms/password-update-form";
import { getMembershipSession } from "@/lib/auth/require-membership";

export const metadata: Metadata = { title: "Reset password | Granite ERP" };

export default async function ResetPasswordPage() {
  const session = await getMembershipSession();
  if (!session) redirect("/login");
  return (
    <main className="mx-auto flex min-h-svh w-full max-w-lg items-center px-6" data-auth-screen>
      <PasswordUpdateForm aal2={session.aal2} requiresMfa={session.requiresMfa} />
    </main>
  );
}
