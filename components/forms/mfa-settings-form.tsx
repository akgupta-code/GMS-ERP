"use client";

import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import {
  type ChangeEvent,
  type FormEvent,
  useCallback,
  useEffect,
  useState,
  useTransition,
} from "react";
import { SettingsRow } from "@/components/shared/settings-row";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { SIGN_IN_DESTINATION_PATH, TOTP_CODE_PATTERN } from "@/constants/auth";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import type { MembershipRole } from "@/types/membership";

interface MfaSettingsFormProps {
  embedded?: boolean;
  hasTotp: boolean;
  role: MembershipRole;
}

interface EmbeddedBodyProps {
  enableButton: ReactNode;
  error: string;
  form: ReactNode;
  hasTotp: boolean;
}

/** The embedded section always draws its status row; the body adds only the open flow or a failure. */
function embeddedBody({ enableButton, error, form, hasTotp }: EmbeddedBodyProps): {
  action: ReactNode;
  content: ReactNode;
} {
  if (hasTotp) {
    return {
      action: null,
      content: error ? (
        <p className="text-destructive text-sm" role="alert">
          {error}
        </p>
      ) : null,
    };
  }
  if (form) return { action: null, content: form };
  return {
    action: enableButton,
    content: error ? <p className="text-destructive text-sm">{error}</p> : null,
  };
}

export function MfaSettingsForm({ embedded = false, hasTotp, role }: MfaSettingsFormProps) {
  const router = useRouter();
  const [supabase] = useState(createBrowserSupabaseClient);
  const [factorId, setFactorId] = useState("");
  const [qrCode, setQrCode] = useState("");
  const [secret, setSecret] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [cleanupReady, setCleanupReady] = useState(false);
  const [pending, startTransition] = useTransition();

  const cleanupUnverifiedFactors = useCallback(async () => {
    const { data, error: listError } = await supabase.auth.mfa.listFactors();
    if (listError) throw listError;
    const unverifiedFactors = data.all.filter(
      (factor) => factor.factor_type === "totp" && factor.status === "unverified"
    );
    const results = await Promise.all(
      unverifiedFactors.map(({ id }) => supabase.auth.mfa.unenroll({ factorId: id }))
    );
    if (results.some(({ error: unenrollError }) => unenrollError))
      throw new Error("Unverified factors could not be removed.");
  }, [supabase]);

  useEffect(() => {
    let cancelled = false;
    cleanupUnverifiedFactors()
      .then(() => {
        if (!cancelled) setCleanupReady(true);
      })
      .catch(() => {
        if (!cancelled) {
          setCleanupReady(true);
          setError("Unverified authenticator setup could not be cleaned up. Try again.");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [cleanupUnverifiedFactors]);

  const beginEnrollment = useCallback(() => {
    setError("");
    startTransition(async () => {
      try {
        await cleanupUnverifiedFactors();
      } catch {
        setError("Unverified authenticator setup could not be cleaned up. Try again.");
        return;
      }
      const { data, error: enrollError } = await supabase.auth.mfa.enroll({ factorType: "totp" });
      if (enrollError) {
        setError("Authenticator setup could not start.");
        return;
      }
      setFactorId(data.id);
      setQrCode(data.totp.qr_code);
      setSecret(data.totp.secret);
    });
  }, [cleanupUnverifiedFactors, supabase]);

  const verifyEnrollment = useCallback(
    (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      setError("");
      if (!TOTP_CODE_PATTERN.test(code)) {
        setError("Enter the six-digit code from your authenticator.");
        return;
      }
      startTransition(async () => {
        const challenge = await supabase.auth.mfa.challenge({ factorId });
        if (challenge.error) {
          setError("Authenticator code could not be verified.");
          return;
        }
        const verification = await supabase.auth.mfa.verify({
          challengeId: challenge.data.id,
          code,
          factorId,
        });
        if (verification.error) {
          setError("That code didn’t match. Try again.");
          return;
        }
        router.refresh();
        router.replace(SIGN_IN_DESTINATION_PATH);
      });
    },
    [code, factorId, router, supabase]
  );

  const continueToWorkspace = useCallback(() => {
    router.replace(SIGN_IN_DESTINATION_PATH);
    router.refresh();
  }, [router]);
  const changeCode = useCallback((event: ChangeEvent<HTMLInputElement>) => {
    setCode(event.target.value);
  }, []);

  const requirement =
    role === "admin"
      ? "Administrators must verify with an authenticator."
      : "Authenticator verification is optional for employees.";

  const setupButton = (
    <Button disabled={pending || !cleanupReady} onClick={beginEnrollment} type="button">
      Set up authenticator
    </Button>
  );

  const enableButton = (
    <Button disabled={pending || !cleanupReady} onClick={beginEnrollment} size="sm" type="button">
      Enable 2FA
    </Button>
  );

  // Shared by the settings section and the enrollment screen; only the presentation differs.
  const verificationForm = factorId ? (
    <form aria-busy={pending} onSubmit={verifyEnrollment}>
      <FieldGroup className={embedded ? "max-w-sm gap-5" : "gap-5"}>
        {/* biome-ignore lint/performance/noImgElement: Supabase returns an inline TOTP QR SVG. */}
        <img
          alt="Scan this QR code with your authenticator app"
          className="size-48 border bg-white p-2"
          height={192}
          src={qrCode}
          width={192}
        />
        <p className="break-all font-mono text-xs">{secret}</p>
        <Field>
          <FieldLabel htmlFor="enroll-code">Verification code</FieldLabel>
          <Input
            autoComplete="one-time-code"
            autoFocus
            id="enroll-code"
            inputMode="numeric"
            maxLength={6}
            onChange={changeCode}
            value={code}
          />
        </Field>
        {Boolean(error) && <FieldError>{error}</FieldError>}
        <Button
          className={
            embedded
              ? "self-end disabled:bg-muted disabled:text-muted-foreground disabled:opacity-100"
              : undefined
          }
          disabled={pending}
          type="submit"
        >
          Verify authenticator
        </Button>
      </FieldGroup>
    </form>
  ) : null;

  if (embedded) {
    const { action, content } = embeddedBody({
      enableButton,
      error,
      form: verificationForm,
      hasTotp,
    });
    return (
      <>
        <SettingsRow action={action} label="Two-factor authentication">
          <span className="inline-flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className={cn(
                "size-1.5 rounded-full",
                hasTotp ? "bg-success" : "bg-muted-foreground"
              )}
            />
            {hasTotp ? "Enabled" : "Not enabled"}
          </span>
        </SettingsRow>
        {content}
      </>
    );
  }

  let enrollmentContent: ReactNode;
  if (hasTotp) {
    enrollmentContent = (
      <div className="flex flex-col gap-3">
        <p className="text-sm">Authenticator enabled</p>
        {Boolean(error) && (
          <p className="text-destructive text-sm" role="alert">
            {error}
          </p>
        )}
      </div>
    );
  } else if (verificationForm) {
    enrollmentContent = verificationForm;
  } else {
    enrollmentContent = (
      <div className="flex flex-col items-start gap-4">
        {Boolean(error) && <p className="text-destructive text-sm">{error}</p>}
        {setupButton}
        {role === "employee" && (
          <Button onClick={continueToWorkspace} type="button" variant="ghost">
            Continue without authenticator
          </Button>
        )}
      </div>
    );
  }

  return (
    <section className="flex flex-col gap-6">
      <div>
        <h1 className="font-heading text-3xl tracking-tight">Authenticator security</h1>
        <p className="mt-2 text-muted-foreground text-sm">{requirement}</p>
      </div>
      {enrollmentContent}
    </section>
  );
}
