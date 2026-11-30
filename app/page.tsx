import { redirect } from "next/navigation";
import { AuthScreen } from "@/components/auth/auth-screen";
import { getMembershipSession } from "@/lib/auth/require-membership";
import { resolveSignInEntry } from "@/lib/auth/sign-in-entry";

export default async function Home() {
  const entry = resolveSignInEntry(await getMembershipSession());
  if ("redirectTo" in entry) redirect(entry.redirectTo);
  return <AuthScreen startAtMfa={entry.startAtMfa} />;
}
