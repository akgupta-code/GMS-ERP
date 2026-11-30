import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { InviteActivationForm } from "@/components/forms/invite-activation-form";

const INVITE_TOKEN_PATTERN = /^[a-f0-9]{64}$/i;

export const metadata: Metadata = {
  referrer: "no-referrer",
  title: "Activate account | Granite ERP",
};

interface InvitePageProps {
  params: Promise<{ token: string }>;
}

export default async function InvitePage({ params }: InvitePageProps) {
  const { token } = await params;
  if (!INVITE_TOKEN_PATTERN.test(token)) notFound();
  return (
    <main className="mx-auto flex min-h-svh w-full max-w-lg items-center px-6" data-auth-screen>
      <InviteActivationForm token={token.toLowerCase()} />
    </main>
  );
}
