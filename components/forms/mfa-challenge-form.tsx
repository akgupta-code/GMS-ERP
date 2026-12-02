"use client";

import { REGEXP_ONLY_DIGITS } from "input-otp";
import { ArrowLeftIcon } from "lucide-react";
import { type FormEvent, useCallback, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";
import { TOTP_CODE_PATTERN } from "@/constants/auth";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";

interface MfaChallengeFormProps {
  challengeId: string;
  factorId: string;
  /** Returns to the credentials step, signing the pending local session out and resetting the flow. */
  onBack: () => Promise<void>;
  /** Runs after a successful code verification; may redirect or finish the sign-in. */
  onVerified: () => Promise<void>;
  /** The flow is still opening the challenge it started before this form mounted. */
  pending?: boolean;
}

export function MfaChallengeForm({
  challengeId,
  factorId,
  onBack,
  onVerified,
  pending = false,
}: MfaChallengeFormProps) {
  const [supabase] = useState(createBrowserSupabaseClient);
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [submitting, startTransition] = useTransition();
  const busy = pending || submitting;

  const submit = useCallback(
    (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      setError("");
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
        try {
          await onVerified();
        } catch {
          await supabase.auth.signOut();
          setError("Unable to verify workspace access.");
        }
      });
    },
    [challengeId, code, factorId, onVerified, supabase]
  );

  const back = useCallback(() => {
    startTransition(async () => {
      await onBack();
    });
  }, [onBack]);

  return (
    <form aria-busy={busy} aria-labelledby="auth-heading" onSubmit={submit}>
      <FieldGroup className="gap-6">
        <Field>
          <FieldLabel htmlFor="mfa-code">Authenticator code</FieldLabel>
          <InputOTP
            autoComplete="one-time-code"
            autoFocus
            id="mfa-code"
            inputMode="numeric"
            maxLength={6}
            onChange={setCode}
            pattern={REGEXP_ONLY_DIGITS}
            value={code}
          >
            <InputOTPGroup>
              {Array.from({ length: 6 }, (_, index) => (
                <InputOTPSlot index={index} key={index} />
              ))}
            </InputOTPGroup>
          </InputOTP>
        </Field>
        {Boolean(error) && <FieldError>{error}</FieldError>}
        <Button className="min-h-12 w-full" disabled={busy} type="submit">
          Verify and sign in
        </Button>
        <Button disabled={busy} onClick={back} type="button" variant="ghost">
          <ArrowLeftIcon data-icon="inline-start" />
          Back to sign in
        </Button>
      </FieldGroup>
    </form>
  );
}
