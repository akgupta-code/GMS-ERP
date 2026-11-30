import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthScreen } from "@/components/auth/auth-screen";
import { getMembershipSession } from "@/lib/auth/require-membership";
import { resolveSignInEntry } from "@/lib/auth/sign-in-entry";

export const metadata: Metadata = {
  description: "Sign in to your Granite ERP workspace.",
  title: "Sign in | Granite ERP",
};

export default async function LoginPage() {
  const entry = resolveSignInEntry(await getMembershipSession());
  if ("redirectTo" in entry) redirect(entry.redirectTo);
  return <AuthScreen startAtMfa={entry.startAtMfa} />;
}
