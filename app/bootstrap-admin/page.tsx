import type { Metadata } from "next";
import { BootstrapAdminForm } from "@/components/forms/bootstrap-admin-form";

export const metadata: Metadata = {
  title: "Initial administrator setup | Granite ERP",
};

export default function BootstrapAdminPage() {
  return (
    <main className="mx-auto flex min-h-svh w-full max-w-lg items-center px-6" data-auth-screen>
      <BootstrapAdminForm />
    </main>
  );
}
