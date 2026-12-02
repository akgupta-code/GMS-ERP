"use client";

import { ArrowLeftIcon } from "lucide-react";
import { type ChangeEvent, type FormEvent, useCallback, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import { signInSchema } from "@/lib/validations/auth";

interface PasswordResetRequestFormProps {
  /** The address shared with the sign-in step; the flow owns it. */
  email: string;
  onBack: () => void;
  onEmailChange: (event: ChangeEvent<HTMLInputElement>) => void;
}

export function PasswordResetRequestForm({
  email,
  onBack,
  onEmailChange,
}: PasswordResetRequestFormProps) {
  const [supabase] = useState(createBrowserSupabaseClient);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [pending, startTransition] = useTransition();

  const submit = useCallback(
    (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      setError("");
      const parsed = signInSchema.shape.email.safeParse(email);
      if (!parsed.success) {
        setError("Enter a valid email address.");
        return;
      }
      startTransition(async () => {
        const redirectTo = `${window.location.origin}/auth/callback?next=/reset-password`;
        const { error: resetError } = await supabase.auth.resetPasswordForEmail(parsed.data, {
          redirectTo,
        });
        if (resetError) {
          setError(
            "Password reset email could not be sent. Check the email delivery configuration."
          );
          return;
        }
        setNotice(
          "If the account exists, the reset request was accepted. Delivery is not confirmed."
        );
      });
    },
    [email, supabase]
  );

  return (
    <form aria-busy={pending} aria-labelledby="auth-heading" onSubmit={submit}>
      <FieldGroup className="gap-6">
        <Field>
          <FieldLabel htmlFor="reset-email">Email address</FieldLabel>
          <Input
            autoComplete="email"
            id="reset-email"
            onChange={onEmailChange}
            required
            type="email"
            value={email}
          />
        </Field>
        {Boolean(error) && <FieldError>{error}</FieldError>}
        {Boolean(notice) && (
          <p aria-live="polite" className="text-muted-foreground text-sm">
            {notice}
          </p>
        )}
        <Button className="min-h-12 w-full" disabled={pending} type="submit">
          Request password reset
        </Button>
        <Button onClick={onBack} type="button" variant="ghost">
          <ArrowLeftIcon data-icon="inline-start" />
          Back to sign in
        </Button>
      </FieldGroup>
    </form>
  );
}
