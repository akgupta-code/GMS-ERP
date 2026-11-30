"use client";

import { type ChangeEvent, type FormEvent, useCallback, useState, useTransition } from "react";
import { PasswordInput } from "@/components/forms/fields/password-input";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import { signInSchema } from "@/lib/validations/auth";

interface SignInFormProps {
  /** The address shared with the reset step; the flow owns it. */
  email: string;
  /** An error the flow raised while this form was not mounted, such as a failed MFA start. */
  initialError?: string;
  onEmailChange: (event: ChangeEvent<HTMLInputElement>) => void;
  onForgotPassword: () => void;
  /** Runs after a successful password sign-in; may redirect or move the flow to the code step. */
  onSignedIn: () => Promise<void>;
  /** The flow is still finishing work that started before this form mounted. */
  pending?: boolean;
}

export function SignInForm({
  email,
  initialError = "",
  onEmailChange,
  onForgotPassword,
  onSignedIn,
  pending = false,
}: SignInFormProps) {
  const [supabase] = useState(createBrowserSupabaseClient);
  const [password, setPassword] = useState("");
  const [error, setError] = useState(initialError);
  const [submitting, startTransition] = useTransition();
  const busy = pending || submitting;

  const submit = useCallback(
    (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      setError("");
      const parsed = signInSchema.safeParse({ email, password });
      if (!parsed.success) {
        setError("Enter a valid email address and password.");
        return;
      }
      startTransition(async () => {
        const { error: signInError } = await supabase.auth.signInWithPassword(parsed.data);
        if (signInError) {
          setError("Email or password doesn’t match.");
          return;
        }
        try {
          await onSignedIn();
        } catch (cause) {
          setError(cause instanceof Error ? cause.message : "Unable to verify workspace access.");
          await supabase.auth.signOut();
        }
      });
    },
    [email, onSignedIn, password, supabase]
  );
  const changePassword = useCallback((event: ChangeEvent<HTMLInputElement>) => {
    setPassword(event.target.value);
  }, []);

  return (
    <form aria-busy={busy} aria-labelledby="auth-heading" onSubmit={submit}>
      <FieldGroup className="gap-6">
        <Field>
          <FieldLabel htmlFor="email">Email address</FieldLabel>
          <Input
            autoComplete="username"
            id="email"
            onChange={onEmailChange}
            required
            type="email"
            value={email}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="password">Password</FieldLabel>
          <PasswordInput
            autoComplete="current-password"
            id="password"
            onChange={changePassword}
            required
            value={password}
          />
        </Field>
        {Boolean(error) && <FieldError>{error}</FieldError>}
        <Button className="min-h-12 w-full justify-between" disabled={busy} type="submit">
          Sign in
        </Button>
        <Button onClick={onForgotPassword} type="button" variant="ghost">
          Forgot password?
        </Button>
      </FieldGroup>
    </form>
  );
}
