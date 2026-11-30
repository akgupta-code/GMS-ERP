"use client";

import { useRouter } from "next/navigation";
import { type ChangeEvent, type FormEvent, useCallback, useState, useTransition } from "react";
import { PasswordInput } from "@/components/forms/fields/password-input";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { SIGN_IN_DESTINATION_PATH } from "@/constants/auth";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import { useActivateInvite } from "@/queries/auth/use-activate-invite";

interface InviteActivationFormProps {
  token: string;
}

export function InviteActivationForm({ token }: InviteActivationFormProps) {
  const router = useRouter();
  const activateInvite = useActivateInvite();
  const [supabase] = useState(createBrowserSupabaseClient);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  const submit = useCallback(
    (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      setError("");
      if (password.length < 12 || password.length > 128) {
        setError("Use a password between 12 and 128 characters.");
        return;
      }
      startTransition(async () => {
        const result = await activateInvite.mutateAsync({ email, password, token });
        if (!result.ok) {
          setError(
            result.requestId
              ? `${result.message ?? "Activation needs administrator review."} Request ID: ${result.requestId}`
              : (result.message ?? "Invite could not be activated.")
          );
          return;
        }
        const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
        if (signInError) {
          setError("Account created. Sign in to continue.");
          router.replace("/login");
          return;
        }
        router.replace(result.role === "admin" ? "/settings/security" : SIGN_IN_DESTINATION_PATH);
        router.refresh();
      });
    },
    [activateInvite, email, password, router, supabase, token]
  );
  const changeEmail = useCallback((event: ChangeEvent<HTMLInputElement>) => {
    setEmail(event.target.value);
  }, []);
  const changePassword = useCallback((event: ChangeEvent<HTMLInputElement>) => {
    setPassword(event.target.value);
  }, []);

  return (
    <section className="w-full">
      <h1 className="mb-8 font-heading text-3xl tracking-tight">Activate your account</h1>
      <form aria-busy={pending} onSubmit={submit}>
        <FieldGroup className="gap-6">
          <Field>
            <FieldLabel htmlFor="invite-email">Account email (not verified)</FieldLabel>
            <Input
              autoComplete="email"
              id="invite-email"
              onChange={changeEmail}
              required
              type="email"
              value={email}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="invite-password">Create password</FieldLabel>
            <PasswordInput
              autoComplete="new-password"
              id="invite-password"
              minLength={12}
              onChange={changePassword}
              required
              value={password}
            />
          </Field>
          {Boolean(error) && <FieldError>{error}</FieldError>}
          <Button disabled={pending} type="submit">
            Activate account
          </Button>
        </FieldGroup>
      </form>
    </section>
  );
}
