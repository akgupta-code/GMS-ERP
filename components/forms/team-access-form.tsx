"use client";

import { type FormEvent, useCallback, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useAccessSettings } from "@/queries/auth/use-access-settings";
import { pluralize } from "@/utils/pluralize";

interface TeamAccessFormProps {
  /** When set, a Cancel button sits beside the create button. */
  onCancel?: () => void;
  onCreated: () => void;
}

export function TeamAccessForm({ onCancel, onCreated }: TeamAccessFormProps) {
  const { createInviteMutation } = useAccessSettings();
  const [role, setRole] = useState<"admin" | "employee">("employee");
  const [validityDays, setValidityDays] = useState("3");
  const [transitionPending, startTransition] = useTransition();
  const pending = createInviteMutation.isPending || transitionPending;

  const create = useCallback(
    (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      const days = validityDays === "never" ? null : Number(validityDays);
      startTransition(async () => {
        try {
          await createInviteMutation.mutateAsync({ role, validityDays: days });
          onCreated();
        } catch {
          // The mutation error is displayed below without closing the dialog.
        }
      });
    },
    [createInviteMutation, onCreated, role, validityDays]
  );
  const changeRole = useCallback((value: string | null) => {
    if (value !== "admin" && value !== "employee") return;
    setRole(value);
    if (value === "admin") {
      setValidityDays((current) => (current === "30" || current === "never" ? "3" : current));
    }
  }, []);
  const changeValidity = useCallback((value: string | null) => {
    if (value) setValidityDays(value);
  }, []);

  return (
    <form aria-busy={createInviteMutation.isPending || transitionPending} onSubmit={create}>
      <FieldGroup className="gap-4">
        <Field>
          <FieldLabel htmlFor="invite-role">Role</FieldLabel>
          <Select onValueChange={changeRole} value={role}>
            <SelectTrigger id="invite-role">
              <SelectValue>{role === "admin" ? "Admin" : "Employee"}</SelectValue>
            </SelectTrigger>
            <SelectContent alignItemWithTrigger={false}>
              <SelectGroup>
                <SelectItem value="admin">Admin</SelectItem>
                <SelectItem value="employee">Employee</SelectItem>
              </SelectGroup>
            </SelectContent>
          </Select>
        </Field>
        <Field>
          <FieldLabel htmlFor="invite-expiry">Expires</FieldLabel>
          <Select onValueChange={changeValidity} value={validityDays}>
            <SelectTrigger id="invite-expiry">
              <SelectValue>
                {validityDays === "never" ? "Never" : pluralize(validityDays, "day")}
              </SelectValue>
            </SelectTrigger>
            <SelectContent alignItemWithTrigger={false}>
              <SelectGroup>
                <SelectItem value="3">3 days</SelectItem>
                <SelectItem value="7">7 days</SelectItem>
                {role === "employee" && (
                  <>
                    <SelectItem value="30">30 days</SelectItem>
                    <SelectItem value="never">Never</SelectItem>
                  </>
                )}
              </SelectGroup>
            </SelectContent>
          </Select>
        </Field>
        {onCancel ? (
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button disabled={pending} onClick={onCancel} type="button" variant="outline">
              Cancel
            </Button>
            <Button disabled={pending} type="submit">
              Create link
            </Button>
          </div>
        ) : (
          <Button disabled={pending} type="submit">
            Create link
          </Button>
        )}
      </FieldGroup>
      {Boolean(createInviteMutation.isError) && (
        <p className="mt-4 text-destructive text-sm">
          {createInviteMutation.error?.message ?? "Unable to create invite."}
        </p>
      )}
    </form>
  );
}
