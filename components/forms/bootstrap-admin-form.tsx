"use client";

import { useRouter } from "next/navigation";
import { type ChangeEvent, type FormEvent, useCallback, useState, useTransition } from "react";
import { PasswordInput } from "@/components/forms/fields/password-input";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import { useBootstrapAdmin } from "@/queries/auth/use-bootstrap-admin";

export function BootstrapAdminForm() {
  const router = useRouter();
  const bootstrapAdmin = useBootstrapAdmin();
  const [supabase] = useState(createBrowserSupabaseClient);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [bootstrapSecret, setBootstrapSecret] = useState("");
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  const submit = useCallback(
    (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      setError("");
      startTransition(async () => {
        const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
        if (signInError) {
          setError("Sign in with the confirmed Dashboard-created account could not be completed.");
          return;
        }
        const result = await bootstrapAdmin.mutateAsync({ bootstrapSecret });
        if (!result.ok) {
          await supabase.auth.signOut();
          setError("Initial administrator claim could not be completed.");
          return;
        }
        router.replace("/settings/security");
        router.refresh();
      });
    },
    [bootstrapAdmin, bootstrapSecret, email, password, router, supabase]
  );
  const changeSecret = useCallback((event: ChangeEvent<HTMLInputElement>) => {
    setBootstrapSecret(event.target.value);
  }, []);
  const changeEmail = useCallback((event: ChangeEvent<HTMLInputElement>) => {
    setEmail(event.target.value);
  }, []);
  const changePassword = useCallback((event: ChangeEvent<HTMLInputElement>) => {
    setPassword(event.target.value);
  }, []);

  return (
    <section className="w-full">
      <h1 className="mb-8 font-heading text-3xl tracking-tight">
        Claim first administrator access
      </h1>
      <p className="mb-6 text-muted-foreground text-sm">
        Sign in with an email-confirmed user created in the Supabase Dashboard. This does not create
        an Auth account.
      </p>
      <form aria-busy={pending} onSubmit={submit}>
        <FieldGroup className="gap-5">
          <Field>
            <FieldLabel htmlFor="bootstrap-secret">Setup secret</FieldLabel>
            <PasswordInput
              autoComplete="off"
              id="bootstrap-secret"
              onChange={changeSecret}
              required
              value={bootstrapSecret}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="bootstrap-email">Email address</FieldLabel>
            <Input
              autoComplete="email"
              id="bootstrap-email"
              onChange={changeEmail}
              required
              type="email"
              value={email}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="bootstrap-password">Dashboard account password</FieldLabel>
            <PasswordInput
              autoComplete="new-password"
              id="bootstrap-password"
              minLength={1}
              onChange={changePassword}
              required
              value={password}
            />
          </Field>
          {Boolean(error) && <FieldError>{error}</FieldError>}
          <Button disabled={pending} type="submit">
            Claim administrator access
          </Button>
        </FieldGroup>
      </form>
    </section>
  );
}
