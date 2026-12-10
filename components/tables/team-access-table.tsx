"use client";

import { formatDistanceToNow } from "date-fns";
import { CheckIcon, ChevronDownIcon, CopyIcon, Trash2Icon } from "lucide-react";
import type { ReactNode } from "react";
import { useCallback, useEffect, useState } from "react";
import { DeleteInviteDialog } from "@/components/modals/delete-invite-dialog";
import { SuspendMemberDialog } from "@/components/modals/suspend-member-dialog";
import { UserAvatar } from "@/components/shared/user-avatar";
import { getRoleLabel, RoleChip } from "@/components/tables/shared/role-chip";
import { TableBodyError } from "@/components/tables/shared/table-body-error";
import { TableBodySkeleton } from "@/components/tables/shared/table-body-skeleton";
import { Button } from "@/components/ui/button";
import { SESSION_STATE_KEYS } from "@/constants/session-state";
import { useSessionState } from "@/hooks/use-session-state";
import { effectiveDisplayName } from "@/lib/profiles/display-name";
import { cn } from "@/lib/utils";
import { inviteExpiredOpenSchema } from "@/lib/validations/session-state";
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
  onSuspend: (member: TeamMember) => void;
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

/** Splits invites into live and expired, each newest first. Expiry uses the browser's clock, as the state labels do. */
function groupInvites(invites: TeamInvite[]): { active: TeamInvite[]; expired: TeamInvite[] } {
  const newestFirst = [...invites].sort(
    (a, b) => Date.parse(b.created_at) - Date.parse(a.created_at)
  );
  return {
    active: newestFirst.filter((invite) => inviteState(invite) !== "Expired"),
    expired: newestFirst.filter((invite) => inviteState(invite) === "Expired"),
  };
}

function inviteLink(invite: TeamInvite, origin: string): string | null {
  return origin && invite.token ? `${origin}/invite/${invite.token}` : null;
}

/** The creator's picture and name. The creator's own invites read "You" beside their own picture. */
function CreatorIdentity({ invite }: { invite: TeamInvite }) {
  const saved = effectiveDisplayName(invite.created_by_display_name, invite.created_by_email);
  const label = invite.created_by_me ? "You" : saved || "Unavailable";
  return (
    <span className="flex min-w-0 items-center gap-2">
      <UserAvatar name={saved} photoUrl={invite.created_by_avatar_url} size="sm" />
      <span className="truncate" title={label}>
        {label}
      </span>
    </span>
  );
}

/** The row's suspend or reactivate action. Suspending asks first; reactivating happens at once. */
function useMemberAction({
  member,
  onSuspend,
  onUpdate,
}: Pick<TeamMemberRowProps, "member" | "onSuspend" | "onUpdate">) {
  return useCallback(() => {
    if (member.status === "active") onSuspend(member);
    else onUpdate({ status: "active", userId: member.userId });
  }, [member, onSuspend, onUpdate]);
}

function ExpiryLine({ relative, state }: { relative: string; state: InviteState }) {
  // An expired link has no status dot, so it does not compete with live ones.
  if (state === "Expired") return <span>{relative}</span>;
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
      <span aria-hidden="true" className="size-1.5 rounded-full bg-amber-700 dark:bg-amber-400" />
      Suspended
    </span>
  );
}

/** A member's picture and name, with the email beneath the name. The name falls back to the email's local part. */
function MemberIdentity({ member }: { member: TeamMember }) {
  const name = effectiveDisplayName(member.displayName, member.email);
  return (
    <span className="flex min-w-0 items-center gap-3">
      <UserAvatar name={name} photoUrl={member.avatarUrl} />
      <span className="flex min-w-0 flex-col">
        <span className="truncate font-medium" title={name}>
          {name}
        </span>
        <span className="truncate text-muted-foreground text-xs" title={member.email}>
          {member.email}
        </span>
      </span>
    </span>
  );
}

function TeamMemberRow({
  disabled,
  isCurrentUser,
  member,
  onSuspend,
  onUpdate,
}: TeamMemberRowProps) {
  const update = useMemberAction({ member, onSuspend, onUpdate });
  const suspended = member.status === "suspended";

  return (
    <tr className={cn("border-b last:border-0", suspended && "bg-muted/20 text-muted-foreground")}>
      <td className="px-4 py-3">
        <div className="max-w-64">
          <MemberIdentity member={member} />
        </div>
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
              className={suspended ? "text-foreground" : "text-destructive"}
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

function TeamMemberCard({
  disabled,
  isCurrentUser,
  member,
  onSuspend,
  onUpdate,
}: TeamMemberRowProps) {
  const update = useMemberAction({ member, onSuspend, onUpdate });
  const suspended = member.status === "suspended";

  return (
    <li
      className={cn(
        "flex flex-col gap-3 px-4 py-4",
        suspended && "bg-muted/20 text-muted-foreground"
      )}
    >
      <MemberIdentity member={member} />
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
              className={suspended ? "text-foreground" : "text-destructive"}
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

  return (
    <tr
      className={cn("border-b last:border-0", unavailable && "bg-muted/20 text-muted-foreground")}
    >
      <td className="px-4 py-3">
        <span className={cn(state === "Expired" && "opacity-60")}>
          <RoleChip role={invite.role} />
        </span>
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
      <td className="px-4 py-3">
        <div className="min-w-0">
          <CreatorIdentity invite={invite} />
        </div>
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

  return (
    <li
      className={cn(
        "flex flex-col gap-3 px-4 py-4",
        unavailable && "bg-muted/20 text-muted-foreground"
      )}
    >
      <div className="flex items-center justify-between gap-3">
        <span className={cn(state === "Expired" && "opacity-60")}>
          <RoleChip role={invite.role} />
        </span>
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
          <dd className="min-w-0 text-muted-foreground">
            <CreatorIdentity invite={invite} />
          </dd>
        </div>
      </dl>
    </li>
  );
}

const GROUP_HEADING_CLASS = "px-4 py-2 text-left font-medium text-muted-foreground text-xs";

interface InviteGroupsProps {
  active: TeamInvite[];
  deleteDisabled: boolean;
  expired: TeamInvite[];
  expiredOpen: boolean;
  onDelete: (invite: TeamInvite) => void;
  onToggleExpired: () => void;
  origin: string;
}

/** A group's heading. Expired is a toggle; Active is a plain label. */
function InviteGroupLabel({
  count,
  expanded,
  onToggle,
  title,
}: {
  count: number;
  expanded?: boolean;
  onToggle?: () => void;
  title: string;
}) {
  const label = `${title} (${count})`;
  if (!onToggle) return <span>{label}</span>;
  return (
    <button
      aria-expanded={expanded}
      className="inline-flex items-center gap-1.5 outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
      onClick={onToggle}
      type="button"
    >
      {label}
      <ChevronDownIcon
        aria-hidden="true"
        className={cn("size-3.5 transition-transform", expanded && "rotate-180")}
      />
    </button>
  );
}

/** The Active and Expired groups in the desktop table. Both share its columns, so they line up. */
function InviteTableRows({
  active,
  deleteDisabled,
  expired,
  expiredOpen,
  onDelete,
  onToggleExpired,
  origin,
}: InviteGroupsProps) {
  return (
    <>
      <tr>
        <th className={GROUP_HEADING_CLASS} colSpan={5} scope="rowgroup">
          <InviteGroupLabel count={active.length} title="Active" />
        </th>
      </tr>
      {active.length === 0 ? (
        <tr>
          <td className="px-4 py-6 text-muted-foreground" colSpan={5}>
            No active invite links.
          </td>
        </tr>
      ) : (
        active.map((invite) => (
          <TeamInviteRow
            deleteDisabled={deleteDisabled}
            invite={invite}
            key={invite.id}
            link={inviteLink(invite, origin)}
            onDelete={onDelete}
          />
        ))
      )}
      {expired.length > 0 && (
        <>
          <tr>
            <th className={cn("border-t", GROUP_HEADING_CLASS)} colSpan={5} scope="rowgroup">
              <InviteGroupLabel
                count={expired.length}
                expanded={expiredOpen}
                onToggle={onToggleExpired}
                title="Expired"
              />
            </th>
          </tr>
          {expiredOpen
            ? expired.map((invite) => (
                <TeamInviteRow
                  deleteDisabled={deleteDisabled}
                  invite={invite}
                  key={invite.id}
                  link={inviteLink(invite, origin)}
                  onDelete={onDelete}
                />
              ))
            : null}
        </>
      )}
    </>
  );
}

/** The same two groups for the mobile list, each under its heading. */
function InviteCardGroups({
  active,
  deleteDisabled,
  expired,
  expiredOpen,
  onDelete,
  onToggleExpired,
  origin,
}: InviteGroupsProps) {
  return (
    <>
      <div className={GROUP_HEADING_CLASS}>
        <InviteGroupLabel count={active.length} title="Active" />
      </div>
      <ul aria-label="Active invite links" className="flex flex-col divide-y">
        {active.length === 0 ? (
          <li className="px-4 py-6 text-muted-foreground text-sm">No active invite links.</li>
        ) : (
          active.map((invite) => (
            <TeamInviteCard
              deleteDisabled={deleteDisabled}
              invite={invite}
              key={invite.id}
              link={inviteLink(invite, origin)}
              onDelete={onDelete}
            />
          ))
        )}
      </ul>
      {expired.length > 0 && (
        <>
          <div className={cn("border-t", GROUP_HEADING_CLASS)}>
            <InviteGroupLabel
              count={expired.length}
              expanded={expiredOpen}
              onToggle={onToggleExpired}
              title="Expired"
            />
          </div>
          {expiredOpen ? (
            <ul aria-label="Expired invite links" className="flex flex-col divide-y">
              {expired.map((invite) => (
                <TeamInviteCard
                  deleteDisabled={deleteDisabled}
                  invite={invite}
                  key={invite.id}
                  link={inviteLink(invite, origin)}
                  onDelete={onDelete}
                />
              ))}
            </ul>
          ) : null}
        </>
      )}
    </>
  );
}

type UpdateMembershipMutation = ReturnType<typeof useAccessSettings>["updateMembershipMutation"];

/** The suspend confirmation: the member waiting for it, and the write that suspends them once confirmed. */
function useSuspendConfirm(updateMembershipMutation: UpdateMembershipMutation) {
  // The target outlives the dialog's close, so the title does not change while it animates out.
  const [suspendTarget, setSuspendTarget] = useState<TeamMember | null>(null);
  const [suspendOpen, setSuspendOpen] = useState(false);
  const requestSuspend = useCallback(
    (member: TeamMember) => {
      updateMembershipMutation.reset();
      setSuspendTarget(member);
      setSuspendOpen(true);
    },
    [updateMembershipMutation]
  );
  const changeOpen = useCallback(
    (open: boolean) => {
      if (open || updateMembershipMutation.isPending) return;
      updateMembershipMutation.reset();
      setSuspendOpen(false);
    },
    [updateMembershipMutation]
  );
  const confirm = useCallback(() => {
    if (!suspendTarget) return;
    updateMembershipMutation.mutate(
      { status: "suspended", userId: suspendTarget.userId },
      { onSuccess: () => setSuspendOpen(false) }
    );
  }, [suspendTarget, updateMembershipMutation]);
  const suspendDialog = {
    error: suspendOpen ? (updateMembershipMutation.error?.message ?? null) : null,
    name: suspendTarget
      ? effectiveDisplayName(suspendTarget.displayName, suspendTarget.email)
      : null,
    onConfirm: confirm,
    onOpenChange: changeOpen,
    open: suspendOpen,
    pending: updateMembershipMutation.isPending,
  };
  return { requestSuspend, suspendDialog };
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
  // The target outlives the dialog's close, so the role label does not change while it animates out.
  const [deleteTarget, setDeleteTarget] = useState<TeamInvite | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [expiredOpen, setExpiredOpen] = useSessionState(
    SESSION_STATE_KEYS.inviteExpiredOpen,
    inviteExpiredOpenSchema,
    false
  );
  const toggleExpired = useCallback(() => setExpiredOpen((open) => !open), [setExpiredOpen]);
  const { requestSuspend, suspendDialog } = useSuspendConfirm(updateMembershipMutation);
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
      setDeleteOpen(true);
    },
    [resetDelete]
  );
  const changeDeleteOpen = useCallback(
    (open: boolean) => {
      if (open || deletePending) return;
      resetDelete();
      setDeleteOpen(false);
    },
    [deletePending, resetDelete]
  );
  const confirmDelete = useCallback(() => {
    if (!deleteTarget) return;
    deleteMutate(deleteTarget.id, { onSuccess: () => setDeleteOpen(false) });
  }, [deleteMutate, deleteTarget]);
  const otherMembers =
    accessSettings?.employees.filter((member) => member.userId !== currentUserId) ?? [];
  const { active, expired } = groupInvites(accessSettings?.invites ?? []);
  const inviteGroups: InviteGroupsProps = {
    active,
    deleteDisabled: deletePending,
    expired,
    expiredOpen,
    onDelete: requestDelete,
    onToggleExpired: toggleExpired,
    origin,
  };

  return (
    <>
      {view === "people" && (
        <div className="min-w-0">
          <div className={cn("overflow-x-auto", !(loading || loadError) && "hidden sm:block")}>
            <table className="w-full min-w-[640px] table-fixed text-left text-sm">
              <colgroup>
                <col />
                <col className="w-36" />
                <col className="w-32" />
                <col className="w-56" />
              </colgroup>
              <thead className="border-b">
                <tr className="text-muted-foreground text-xs">
                  <th className="px-4 py-2.5 font-normal">Member</th>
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
                    onSuspend={requestSuspend}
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
                  onSuspend={requestSuspend}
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
            <table className="w-full min-w-[752px] table-fixed text-left text-sm">
              <colgroup>
                <col className="w-32" />
                <col className="w-48" />
                <col className="w-28" />
                <col />
                <col className="w-40" />
              </colgroup>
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
                <InviteTableRows {...inviteGroups} />
              </TeamAccessBody>
            </table>
          </div>
          {!(loading || loadError) && (
            <div className="sm:hidden">
              <InviteCardGroups {...inviteGroups} />
            </div>
          )}
        </div>
      )}
      <DeleteInviteDialog
        error={deleteInviteMutation.error?.message ?? null}
        onConfirm={confirmDelete}
        onOpenChange={changeDeleteOpen}
        open={deleteOpen}
        pending={deletePending}
        role={deleteTarget?.role ?? null}
      />
      <SuspendMemberDialog {...suspendDialog} />
      {!suspendDialog.open && Boolean(updateMembershipMutation.error) && (
        <p className="border-t px-4 py-3 text-destructive text-sm" role="alert">
          {updateMembershipMutation.error?.message}
        </p>
      )}
    </>
  );
}
