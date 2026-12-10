"use client";

import { useRouter } from "next/navigation";
import { type ChangeEvent, type FormEvent, useCallback, useState, useTransition } from "react";
import { PasswordInput } from "@/components/forms/fields/password-input";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import { useChangePassword } from "@/queries/auth/use-change-password";

interface PasswordChangeFormProps {
  onCancel?: () => void;
}

/** Changes the signed-in member's password. The server checks the current password before it updates. */
export function PasswordChangeForm({ onCancel }: PasswordChangeFormProps) {
  const router = useRouter();
  const passwordChange = useChangePassword();
  const [supabase] = useState(createBrowserSupabaseClient);
  const [currentPassword, setCurrentPassword] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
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
      if (password !== confirmation) {
        setError("Passwords don’t match.");
        return;
      }
      startTransition(async () => {
        try {
          await passwordChange.mutateAsync({ currentPassword, password });
        } catch (changeError) {
          setError(
            changeError instanceof Error ? changeError.message : "Password could not be updated."
          );
          return;
        }
        await supabase.auth.signOut();
        router.replace("/login");
        router.refresh();
      });
    },
    [confirmation, currentPassword, passwordChange, password, router, supabase]
  );

  const changeCurrentPassword = useCallback((event: ChangeEvent<HTMLInputElement>) => {
    setCurrentPassword(event.target.value);
  }, []);
  const changePassword = useCallback((event: ChangeEvent<HTMLInputElement>) => {
    setPassword(event.target.value);
  }, []);
  const changeConfirmation = useCallback((event: ChangeEvent<HTMLInputElement>) => {
    setConfirmation(event.target.value);
  }, []);

  return (
    <form aria-busy={pending} className="w-full" onSubmit={submit}>
      <FieldGroup className="max-w-sm gap-5">
        <Field>
          <FieldLabel htmlFor="current-password">Current password</FieldLabel>
          <PasswordInput
            autoComplete="current-password"
            id="current-password"
            onChange={changeCurrentPassword}
            required
            value={currentPassword}
          />
        </Field>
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
        <Field>
          <FieldLabel htmlFor="confirm-password">Confirm new password</FieldLabel>
          <PasswordInput
            autoComplete="new-password"
            id="confirm-password"
            onChange={changeConfirmation}
            required
            value={confirmation}
          />
        </Field>
        {Boolean(error) && <FieldError>{error}</FieldError>}
        <div className="flex justify-end gap-2">
          {onCancel ? (
            <Button disabled={pending} onClick={onCancel} type="button" variant="outline">
              Cancel
            </Button>
          ) : null}
          <Button
            className="disabled:bg-muted disabled:text-muted-foreground disabled:opacity-100"
            disabled={pending || !currentPassword || !password || !confirmation}
            type="submit"
          >
            Change password
          </Button>
        </div>
      </FieldGroup>
    </form>
  );
}
