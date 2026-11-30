"use client";

import { useRouter } from "next/navigation";
import { type ChangeEvent, useCallback, useEffect, useRef, useState, useTransition } from "react";
import { MfaChallengeForm } from "@/components/forms/mfa-challenge-form";
import { PasswordResetRequestForm } from "@/components/forms/password-reset-request-form";
import { SignInForm } from "@/components/forms/sign-in-form";
import { SIGN_IN_DESTINATION_PATH } from "@/constants/auth";
import { fetchWorkspaceSession } from "@/fetchers/auth";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";

type LoginStep = "credentials" | "mfa" | "reset";

interface LoginFlowProps {
  /**
   * Set by the server when the visitor is signed in at AAL1 with a verified factor, so a reload
   * mid sign-in returns them to the code step instead of the credentials form.
   */
  startAtMfa?: boolean;
}

export function LoginFlow({ startAtMfa = false }: LoginFlowProps) {
  const router = useRouter();
  const [supabase] = useState(createBrowserSupabaseClient);
  const [step, setStep] = useState<LoginStep>(startAtMfa ? "mfa" : "credentials");
  const [email, setEmail] = useState("");
  const [fallbackError, setFallbackError] = useState("");
  const [factorId, setFactorId] = useState("");
  const [challengeId, setChallengeId] = useState("");
  const [pending, startTransition] = useTransition();
  const autoChallengeRef = useRef(false);

  const beginMfaChallenge = useCallback(async () => {
    const { data: factors, error: factorsError } = await supabase.auth.mfa.listFactors();
    const verifiedFactor = factors?.totp.find((factor) => factor.status === "verified");
    if (factorsError || !verifiedFactor) throw new Error("Set up an authenticator to continue.");
    const challenge = await supabase.auth.mfa.challenge({ factorId: verifiedFactor.id });
    if (challenge.error) throw challenge.error;
    setFactorId(verifiedFactor.id);
    setChallengeId(challenge.data.id);
    setStep("mfa");
  }, [supabase]);

  useEffect(() => {
    if (!startAtMfa || autoChallengeRef.current) return;
    autoChallengeRef.current = true;
    startTransition(async () => {
      try {
        await beginMfaChallenge();
      } catch (cause) {
        setStep("credentials");
        setFallbackError(
          cause instanceof Error ? cause.message : "Authenticator verification could not start."
        );
      }
    });
  }, [beginMfaChallenge, startAtMfa]);

  const continueAfterLogin = useCallback(async () => {
    const session = await fetchWorkspaceSession();
    if (!session) {
      await supabase.auth.signOut();
      throw new Error("This account does not have an active workspace membership.");
    }
    if (session.role === "admin" && !session.hasTotp) {
      router.replace("/settings/security");
      return;
    }
    if (session.requiresMfa && !session.aal2) {
      await beginMfaChallenge();
      return;
    }
    router.replace(SIGN_IN_DESTINATION_PATH);
    router.refresh();
  }, [beginMfaChallenge, router, supabase]);

  const backToCredentials = useCallback(async () => {
    try {
      await supabase.auth.signOut({ scope: "local" });
    } catch {
      // Signing in again replaces the session, so a failed sign out must not block the user.
    }
    setFactorId("");
    setChallengeId("");
    setFallbackError("");
    setStep("credentials");
  }, [supabase]);

  const changeEmail = useCallback((event: ChangeEvent<HTMLInputElement>) => {
    setEmail(event.target.value);
  }, []);
  const openReset = useCallback(() => {
    setFallbackError("");
    setStep("reset");
  }, []);
  const closeReset = useCallback(() => {
    setStep("credentials");
  }, []);

  let title = "Welcome back";
  if (step === "mfa") title = "Verify your identity";
  if (step === "reset") title = "Reset password";

  return (
    <div className="w-full min-w-0 max-w-[400px]">
      <div className="mb-9 flex flex-col items-start gap-3">
        <h1
          className="font-heading font-medium text-[32px] leading-[1.2] tracking-[-0.045em]"
          id="auth-heading"
        >
          {title}
        </h1>
        {step === "mfa" && (
          <p className="text-muted-foreground text-sm">
            Enter the code from your authenticator app.
          </p>
        )}
      </div>

      {step === "credentials" && (
        <SignInForm
          email={email}
          initialError={fallbackError}
          onEmailChange={changeEmail}
          onForgotPassword={openReset}
          onSignedIn={continueAfterLogin}
          pending={pending}
        />
      )}

      {step === "mfa" && (
        <MfaChallengeForm
          challengeId={challengeId}
          factorId={factorId}
          onBack={backToCredentials}
          onVerified={continueAfterLogin}
          pending={pending}
        />
      )}

      {step === "reset" && (
        <PasswordResetRequestForm email={email} onBack={closeReset} onEmailChange={changeEmail} />
      )}
    </div>
  );
}
