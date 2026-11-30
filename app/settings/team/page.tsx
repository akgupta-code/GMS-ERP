import { redirect } from "next/navigation";
import { requireMembership } from "@/lib/auth/require-membership";

export default async function TeamSettingsPage() {
  const membership = await requireMembership("admin");
  if (!membership) redirect("/login");
  redirect("/settings");
}
