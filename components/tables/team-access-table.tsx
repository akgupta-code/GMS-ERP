"use client";

import { formatDistanceToNow } from "date-fns";
import { CheckIcon, CopyIcon, Trash2Icon } from "lucide-react";
import type { ReactNode } from "react";
import { useCallback, useEffect, useState } from "react";
import { DeleteInviteDialog } from "@/components/modals/delete-invite-dialog";
import { getRoleLabel, RoleChip } from "@/components/tables/shared/role-chip";
import { TableBodyError } from "@/components/tables/shared/table-body-error";
import { TableBodySkeleton } from "@/components/tables/shared/table-body-skeleton";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useAccessSettings } from "@/queries/auth/use-access-settings";
import type { AccessSettings, TeamInvite, TeamMember } from "@/types/auth";

interface TeamAccessTableProps {
  accessSettings: AccessSettings | null;
  currentUserId: string;
  loadError: string | null;
  loading: boolean;
  onRetry: () => void;
  view: "people" | "invites";
}

interface TeamMemberRowProps {
  disabled: boolean;
  isCurrentUser: boolean;
  member: TeamMember;
  onUpdate: (input: { status: "active" | "suspended"; userId: string }) => void;
}

interface TeamInviteRowProps {
  deleteDisabled: boolean;
  invite: TeamInvite;
  link: string | null;
  onDelete: (invite: TeamInvite) => void;
}

interface TeamAccessBodyProps {
  children: ReactNode;
  colSpan: number;
  label: string;
  loadError: string | null;
  loading: boolean;
  onRetry: () => void;
}

function TeamAccessBody({
  children,
  colSpan,
  label,
  loadError,
  loading,
  onRetry,
}: TeamAccessBodyProps) {
  if (loading) return <TableBodySkeleton columns={colSpan} label={label} rows={3} />;
  if (loadError) return <TableBodyError colSpan={colSpan} message={loadError} onRetry={onRetry} />;
  return <tbody>{children}</tbody>;
}

function formatDate(value: string | Date): string {
  const date = typeof value === "string" ? new Date(value) : value;
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(date);
}

type InviteState = "Active" | "Expired" | "Inactive";

function inviteState(invite: TeamInvite): InviteState {
  if (invite.expires_at && Date.parse(invite.expires_at) <= Date.now()) return "Expired";
  if (!invite.creator_active) return "Inactive";
  return "Active";
}

function describeExpiry(expiresAt: string | null): { absolute: string | null; relative: string } {
  if (!expiresAt) return { absolute: null, relative: "Never" };
  const expires = new Date(expiresAt);
  const absolute = formatDate(expires);
  if (expires.getTime() <= Date.now()) {
    return { absolute, relative: `Expired ${formatDistanceToNow(expires)} ago` };
  }
  return { absolute, relative: formatDistanceToNow(expires, { addSuffix: true }) };
}

function creatorLabel(invite: TeamInvite): string {
  if (invite.created_by_me) return "You";
  return invite.created_by_email ?? "Unavailable";
}

function ExpiryLine({ relative, state }: { relative: string; state: InviteState }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span
        aria-hidden="true"
        className={cn(
          "size-1.5 rounded-full",
          state === "Active" ? "bg-success" : "bg-muted-foreground"
        )}
      />
      {state === "Inactive" ? (
        "Inactive"
      ) : (
        <>
          <span className="sr-only">{state}: </span>
          {relative}
        </>
      )}
    </span>
  );
}

function CopyInviteLinkButton({ link }: { link: string }) {
  const [copied, setCopied] = useState(false);
  const copy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }, [link]);

  useEffect(() => {
    if (!copied) return;
    const timeout = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timeout);
  }, [copied]);

  return (
    <>
      <Button onClick={copy} size="sm" type="button" variant="outline">
        {copied ? (
          <CheckIcon aria-hidden="true" data-icon="inline-start" />
        ) : (
          <CopyIcon aria-hidden="true" data-icon="inline-start" />
        )}
        {copied ? "Copied" : "Copy link"}
      </Button>
      <span className="sr-only" role="status">
        {copied ? "Invite link copied" : ""}
      </span>
    </>
  );
}

/** The origin is only known in the browser, so the copyable link is built after mount. */
function useBrowserOrigin(): string {
  const [origin, setOrigin] = useState("");
  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);
  return origin;
}

function SuspendedLabel() {
  return (
    <span className="inline-flex items-center gap-1.5 text-muted-foreground text-xs">
      <span aria-hidden="true" className="size-1.5 rounded-full bg-amber-500 dark:bg-amber-400" />
      Suspended
    </span>
  );
}

function TeamMemberRow({ disabled, isCurrentUser, member, onUpdate }: TeamMemberRowProps) {
  const update = useCallback(() => {
    onUpdate({
      status: member.status === "active" ? "suspended" : "active",
      userId: member.userId,
    });
  }, [member.status, member.userId, onUpdate]);
  const suspended = member.status === "suspended";

  return (
    <tr className={cn("border-b last:border-0", suspended && "bg-muted/20 text-muted-foreground")}>
      <td className="px-4 py-3">
        <span className="block max-w-64 truncate" title={member.email}>
          {member.email}
        </span>
      </td>
      <td className="px-4 py-3">
        <RoleChip role={member.role} />
      </td>
      <td className="whitespace-nowrap px-4 py-3 text-muted-foreground text-xs">
        {formatDate(member.createdAt)}
      </td>
      <td className="px-4 py-3">
        {!isCurrentUser && (
          <div className="flex items-center justify-end gap-2">
            {suspended && <SuspendedLabel />}
            <Button
              className="text-foreground"
              disabled={disabled}
              onClick={update}
              size="sm"
              variant="outline"
            >
              {suspended ? "Reactivate" : "Suspend"}
            </Button>
          </div>
        )}
      </td>
    </tr>
  );
}

function TeamMemberCard({ disabled, isCurrentUser, member, onUpdate }: TeamMemberRowProps) {
  const update = useCallback(() => {
    onUpdate({
      status: member.status === "active" ? "suspended" : "active",
      userId: member.userId,
    });
  }, [member.status, member.userId, onUpdate]);
  const suspended = member.status === "suspended";

  return (
    <li
      className={cn(
        "flex flex-col gap-3 px-4 py-4",
        suspended && "bg-muted/20 text-muted-foreground"
      )}
    >
      <span className="min-w-0 truncate font-medium" title={member.email}>
        {member.email}
      </span>
      <div className="flex items-center gap-2">
        <RoleChip role={member.role} />
      </div>
      <div className="flex items-end justify-between gap-3">
        <dl className="text-xs">
          <div className="flex flex-col gap-0.5">
            <dt className="text-muted-foreground">Joined</dt>
            <dd className="text-muted-foreground">{formatDate(member.createdAt)}</dd>
          </div>
        </dl>
        {!isCurrentUser && (
          <div className="flex items-center gap-2">
            {suspended && <SuspendedLabel />}
            <Button
              className="text-foreground"
              disabled={disabled}
              onClick={update}
              size="sm"
              variant="outline"
            >
              {suspended ? "Reactivate" : "Suspend"}
            </Button>
          </div>
        )}
      </div>
    </li>
  );
}

function TeamInviteRow({ deleteDisabled, invite, link, onDelete }: TeamInviteRowProps) {
  const state = inviteState(invite);
  const unavailable = state !== "Active";
  const expiry = describeExpiry(invite.expires_at);
  const creator = creatorLabel(invite);

  return (
    <tr
      className={cn("border-b last:border-0", unavailable && "bg-muted/20 text-muted-foreground")}
    >
      <td className="px-4 py-3">
        <RoleChip role={invite.role} />
      </td>
      <td className="px-4 py-3">
        <div className="flex flex-col gap-0.5">
          <span className="whitespace-nowrap">
            <ExpiryLine relative={expiry.relative} state={state} />
          </span>
          {expiry.absolute ? (
            <span className="text-muted-foreground text-xs">{expiry.absolute}</span>
          ) : null}
        </div>
      </td>
      <td className="whitespace-nowrap px-4 py-3 text-muted-foreground text-xs">
        {formatDate(invite.created_at)}
      </td>
      <td className="px-4 py-3 text-muted-foreground text-xs">
        <span className="block max-w-48 truncate" title={creator}>
          {creator}
        </span>
      </td>
      <td className="px-4 py-3">
        <div className="flex items-center justify-end gap-1">
          {!unavailable && link ? <CopyInviteLinkButton link={link} /> : null}
          <DeleteInviteButton disabled={deleteDisabled} invite={invite} onDelete={onDelete} />
        </div>
      </td>
    </tr>
  );
}

function DeleteInviteButton({
  disabled,
  invite,
  onDelete,
}: {
  disabled: boolean;
  invite: TeamInvite;
  onDelete: (invite: TeamInvite) => void;
}) {
  const remove = useCallback(() => onDelete(invite), [invite, onDelete]);
  return (
    <Button
      aria-label={`Delete ${getRoleLabel(invite.role)} invite link created ${formatDate(invite.created_at)}`}
      className="text-muted-foreground hover:text-destructive"
      disabled={disabled}
      onClick={remove}
      size="icon-sm"
      variant="ghost"
    >
      <Trash2Icon />
    </Button>
  );
}

function TeamInviteCard({ deleteDisabled, invite, link, onDelete }: TeamInviteRowProps) {
  const state = inviteState(invite);
  const unavailable = state !== "Active";
  const expiry = describeExpiry(invite.expires_at);
  const creator = creatorLabel(invite);

  return (
    <li
      className={cn(
        "flex flex-col gap-3 px-4 py-4",
        unavailable && "bg-muted/20 text-muted-foreground"
      )}
    >
      <div className="flex items-center justify-between gap-3">
        <RoleChip role={invite.role} />
        <div className="flex items-center gap-1">
          {!unavailable && link ? <CopyInviteLinkButton link={link} /> : null}
          <DeleteInviteButton disabled={deleteDisabled} invite={invite} onDelete={onDelete} />
        </div>
      </div>
      <dl className="grid grid-cols-2 gap-3 text-xs">
        <div className="flex flex-col gap-0.5">
          <dt className="text-muted-foreground">Expires</dt>
          <dd>
            <ExpiryLine relative={expiry.relative} state={state} />
          </dd>
          {expiry.absolute ? <dd className="text-muted-foreground">{expiry.absolute}</dd> : null}
        </div>
        <div className="flex flex-col gap-0.5">
          <dt className="text-muted-foreground">Created</dt>
          <dd className="text-muted-foreground">{formatDate(invite.created_at)}</dd>
        </div>
        <div className="col-span-2 flex min-w-0 flex-col gap-0.5">
          <dt className="text-muted-foreground">Created by</dt>
          <dd className="truncate text-muted-foreground" title={creator}>
            {creator}
          </dd>
        </div>
      </dl>
    </li>
  );
}

export function TeamAccessTable({
  accessSettings,
  currentUserId,
  loadError,
  loading,
  onRetry,
  view,
}: TeamAccessTableProps) {
  const { deleteInviteMutation, updateMembershipMutation } = useAccessSettings();
  const [deleteTarget, setDeleteTarget] = useState<TeamInvite | null>(null);
  const origin = useBrowserOrigin();
  const {
    isPending: deletePending,
    mutate: deleteMutate,
    reset: resetDelete,
  } = deleteInviteMutation;
  const updateMember = useCallback(
    (input: { status: "active" | "suspended"; userId: string }) =>
      updateMembershipMutation.mutate(input),
    [updateMembershipMutation]
  );
  const requestDelete = useCallback(
    (invite: TeamInvite) => {
      resetDelete();
      setDeleteTarget(invite);
    },
    [resetDelete]
  );
  const changeDeleteOpen = useCallback(
    (open: boolean) => {
      if (open || deletePending) return;
      resetDelete();
      setDeleteTarget(null);
    },
    [deletePending, resetDelete]
  );
  const confirmDelete = useCallback(() => {
    if (!deleteTarget) return;
    deleteMutate(deleteTarget.id, { onSuccess: () => setDeleteTarget(null) });
  }, [deleteMutate, deleteTarget]);
  const otherMembers =
    accessSettings?.employees.filter((member) => member.userId !== currentUserId) ?? [];
  const invites = accessSettings?.invites ?? [];

  return (
    <>
      {view === "people" && (
        <div className="min-w-0">
          <div className={cn("overflow-x-auto", !(loading || loadError) && "hidden sm:block")}>
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="border-b">
                <tr className="text-muted-foreground text-xs">
                  <th className="px-4 py-2.5 font-normal">Email</th>
                  <th className="px-4 py-2.5 font-normal">Role</th>
                  <th className="px-4 py-2.5 font-normal">Joined</th>
                  <th className="px-4 py-2.5 text-right font-normal">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <TeamAccessBody
                colSpan={4}
                label="Loading team access"
                loadError={loadError}
                loading={loading}
                onRetry={onRetry}
              >
                {otherMembers.map((member) => (
                  <TeamMemberRow
                    disabled={updateMembershipMutation.isPending}
                    isCurrentUser={member.userId === currentUserId}
                    key={member.userId}
                    member={member}
                    onUpdate={updateMember}
                  />
                ))}
                {otherMembers.length === 0 && (
                  <tr>
                    <td className="px-4 py-6 text-muted-foreground" colSpan={4}>
                      No team members.
                    </td>
                  </tr>
                )}
              </TeamAccessBody>
            </table>
          </div>
          {!(loading || loadError) && (
            <ul aria-label="Team members" className="flex flex-col divide-y sm:hidden">
              {otherMembers.map((member) => (
                <TeamMemberCard
                  disabled={updateMembershipMutation.isPending}
                  isCurrentUser={member.userId === currentUserId}
                  key={member.userId}
                  member={member}
                  onUpdate={updateMember}
                />
              ))}
              {otherMembers.length === 0 && (
                <li className="px-4 py-6 text-muted-foreground text-sm">No team members.</li>
              )}
            </ul>
          )}
        </div>
      )}

      {view === "invites" && (
        <div className="min-w-0">
          <div className={cn("overflow-x-auto", !(loading || loadError) && "hidden sm:block")}>
            <table className="w-full min-w-[680px] text-left text-sm">
              <thead className="border-b">
                <tr className="text-muted-foreground text-xs">
                  <th className="px-4 py-2.5 font-normal">Role</th>
                  <th className="px-4 py-2.5 font-normal">Expires</th>
                  <th className="px-4 py-2.5 font-normal">Created</th>
                  <th className="px-4 py-2.5 font-normal">Created by</th>
                  <th className="px-4 py-2.5 text-right font-normal">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <TeamAccessBody
                colSpan={5}
                label="Loading invite links"
                loadError={loadError}
                loading={loading}
                onRetry={onRetry}
              >
                {invites.map((invite) => (
                  <TeamInviteRow
                    deleteDisabled={deletePending}
                    invite={invite}
                    key={invite.id}
                    link={origin && invite.token ? `${origin}/invite/${invite.token}` : null}
                    onDelete={requestDelete}
                  />
                ))}
                {invites.length === 0 && (
                  <tr>
                    <td className="px-4 py-6 text-muted-foreground" colSpan={5}>
                      No invite links.
                    </td>
                  </tr>
                )}
              </TeamAccessBody>
            </table>
          </div>
          {!(loading || loadError) && (
            <ul aria-label="Invite links" className="flex flex-col divide-y sm:hidden">
              {invites.map((invite) => (
                <TeamInviteCard
                  deleteDisabled={deletePending}
                  invite={invite}
                  key={invite.id}
                  link={origin && invite.token ? `${origin}/invite/${invite.token}` : null}
                  onDelete={requestDelete}
                />
              ))}
              {invites.length === 0 && (
                <li className="px-4 py-6 text-muted-foreground text-sm">No invite links.</li>
              )}
            </ul>
          )}
        </div>
      )}
      <DeleteInviteDialog
        error={deleteInviteMutation.error?.message ?? null}
        onConfirm={confirmDelete}
        onOpenChange={changeDeleteOpen}
        open={deleteTarget !== null}
        pending={deletePending}
        role={deleteTarget?.role ?? null}
      />
      {Boolean(updateMembershipMutation.error) && (
        <p className="border-t px-4 py-3 text-destructive text-sm" role="alert">
          {updateMembershipMutation.error?.message}
        </p>
      )}
    </>
  );
}
