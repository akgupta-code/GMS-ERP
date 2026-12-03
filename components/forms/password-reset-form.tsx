"use client";

import { useRouter } from "next/navigation";
import { type ChangeEvent, type FormEvent, useCallback, useState, useTransition } from "react";
import { PasswordInput } from "@/components/forms/fields/password-input";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";
import { TOTP_CODE_PATTERN } from "@/constants/auth";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import { useResetPassword } from "@/queries/auth/use-reset-password";

interface PasswordResetFormProps {
  aal2: boolean;
  requiresMfa: boolean;
}

/** Sets a new password from a reset link. It never asks for the current password; the change form does. */
export function PasswordResetForm({ aal2, requiresMfa }: PasswordResetFormProps) {
  const router = useRouter();
  const passwordReset = useResetPassword();
  const [supabase] = useState(createBrowserSupabaseClient);
  const [password, setPassword] = useState("");
  const [factorId, setFactorId] = useState("");
  const [challengeId, setChallengeId] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  const submitReset = useCallback(async () => {
    const result = await passwordReset.mutateAsync({ password });
    if (!result.ok) {
      setError("Password could not be updated. Verify your authenticator and try again.");
      return;
    }
    await supabase.auth.signOut();
    router.replace("/login");
    router.refresh();
  }, [password, passwordReset, router, supabase]);

  const beginMfaChallenge = useCallback(() => {
    setError("");
    startTransition(async () => {
      const { data, error: factorsError } = await supabase.auth.mfa.listFactors();
      const verifiedFactor = data?.totp.find((factor) => factor.status === "verified");
      if (factorsError || !verifiedFactor) {
        setError("A verified authenticator is required to update this password.");
        return;
      }
      const { data: challenge, error: challengeError } = await supabase.auth.mfa.challenge({
        factorId: verifiedFactor.id,
      });
      if (challengeError) {
        setError("Authenticator verification could not be started.");
        return;
      }
      setFactorId(verifiedFactor.id);
      setChallengeId(challenge.id);
    });
  }, [supabase]);

  const submit = useCallback(
    (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      setError("");
      if (password.length < 12 || password.length > 128) {
        setError("Use a password between 12 and 128 characters.");
        return;
      }
      if (requiresMfa && !aal2) {
        if (!TOTP_CODE_PATTERN.test(code)) {
          setError("Enter the six-digit code from your authenticator.");
          return;
        }
        startTransition(async () => {
          const { error: verifyError } = await supabase.auth.mfa.verify({
            challengeId,
            code,
            factorId,
          });
          if (verifyError) {
            setError("That code didn’t match. Try again.");
            return;
          }
          await submitReset();
        });
        return;
      }
      startTransition(submitReset);
    },
    [aal2, challengeId, code, factorId, password, requiresMfa, supabase, submitReset]
  );

  const changePassword = useCallback((event: ChangeEvent<HTMLInputElement>) => {
    setPassword(event.target.value);
  }, []);

  return (
    <section className="w-full">
      <h1 className="mb-8 font-heading text-3xl tracking-tight">Choose a new password</h1>
      <form aria-busy={pending} onSubmit={submit}>
        <FieldGroup className="gap-6">
          <Field>
            <FieldLabel htmlFor="new-password">New password</FieldLabel>
            <PasswordInput
              autoComplete="new-password"
              id="new-password"
              onChange={changePassword}
              required
              value={password}
            />
          </Field>
          {requiresMfa && !aal2 && !challengeId && (
            <Button disabled={pending} onClick={beginMfaChallenge} type="button" variant="outline">
              Verify authenticator
            </Button>
          )}
          {requiresMfa && !aal2 && Boolean(challengeId) && (
            <Field>
              <FieldLabel htmlFor="reset-mfa-code">Authenticator code</FieldLabel>
              <InputOTP
                autoComplete="one-time-code"
                autoFocus
                id="reset-mfa-code"
                inputMode="numeric"
                maxLength={6}
                onChange={setCode}
                value={code}
              >
                <InputOTPGroup>
                  {Array.from({ length: 6 }, (_, index) => (
                    <InputOTPSlot index={index} key={index} />
                  ))}
                </InputOTPGroup>
              </InputOTP>
            </Field>
          )}
          {Boolean(error) && <FieldError>{error}</FieldError>}
          <Button disabled={pending || (requiresMfa && !aal2 && !challengeId)} type="submit">
            Update password
          </Button>
        </FieldGroup>
      </form>
    </section>
  );
}
