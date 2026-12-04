"use client";

import { cn } from "cn";
import { HistoryIcon } from "lucide-react";
import { type ReactNode, useId } from "react";
import { DaybookChangeRows } from "@/components/sheets/daybook-change-rows";
import { DaybookPhotoStrip } from "@/components/sheets/daybook-photo-strip";
import { DetailValue } from "@/components/sheets/shared/detail-view";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { describeChanges } from "@/lib/daybook/changes";
import { formatFactoryDateTime } from "@/lib/daybook/factory-time";
import { initialsOf } from "@/lib/daybook/initials";
import type { DaybookEntry, DaybookEntryDetail, DaybookRevision } from "@/types/daybook";

/** What the entry's own sections show: the row the sheet opened from, or the detail once it lands. */
export type DaybookEntryHeader = Pick<
  DaybookEntry,
  | "accountingNote"
  | "authorName"
  | "changedSinceView"
  | "code"
  | "contentRevision"
  | "createdAt"
  | "description"
  | "editedAt"
  | "id"
  | "particulars"
  | "photos"
  | "typeLabel"
  | "version"
>;

interface DaybookEntryContentProps {
  /** The full entry, once the detail read has landed. */
  detail: DaybookEntryDetail | undefined;
  /** When the entry was marked done, or `null` while it is pending. */
  doneAt: string | null;
  /** Whether the change panel is open. The sheet owns it. */
  earlierOpen: boolean;
  /** The entry as the clicked row showed it, or the detail itself. */
  entry: DaybookEntryHeader;
  isAdmin: boolean;
  onToggleEarlier: () => void;
  status: "done" | "pending";
}

/** The content one version of an entry shows. */
type RevisionFields = Pick<DaybookRevision, "description" | "particulars" | "photos">;

/**
 * The entry's particulars as its heading, the description below it, then the photos. The heading is
 * set at 16px on a phone too, where the sheet's own heading rule would otherwise enlarge it.
 */
function RevisionContent({ revision }: { revision: RevisionFields }) {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-1.5">
        <h3 className="!text-base font-medium leading-6 [overflow-wrap:anywhere]">
          {revision.particulars}
        </h3>
        {revision.description ? (
          <p className="whitespace-pre-line text-foreground/80 text-sm leading-6 [overflow-wrap:anywhere]">
            {revision.description}
          </p>
        ) : null}
      </div>
      <DaybookPhotoStrip photos={revision.photos} />
    </div>
  );
}

/** The author's name over the email. The email waits for the detail read, which carries it. */
function AuthorEmail({ detail }: { detail: DaybookEntryDetail | undefined }) {
  if (detail === undefined) return <Skeleton className="mt-1 h-3 w-40" />;
  if (!detail.authorEmail) return null;
  return (
    <p className="text-muted-foreground text-xs [overflow-wrap:anywhere]">{detail.authorEmail}</p>
  );
}

interface EntryAuthorProps {
  detail: DaybookEntryDetail | undefined;
  entry: DaybookEntryHeader;
  status: "done" | "pending";
}

/** The author with an avatar, then the type and, once done, the Done badge at the right. */
function EntryAuthor({ detail, entry, status }: EntryAuthorProps) {
  return (
    <div className="flex min-w-0 items-start gap-3">
      <Avatar aria-hidden="true">
        <AvatarFallback>{initialsOf(entry.authorName)}</AvatarFallback>
      </Avatar>
      <div className="flex min-w-0 flex-1 flex-col">
        <p className="font-medium text-sm [overflow-wrap:anywhere]">{entry.authorName}</p>
        <AuthorEmail detail={detail} />
      </div>
      <div className="flex shrink-0 flex-wrap justify-end gap-2">
        <Badge variant="secondary">{entry.typeLabel}</Badge>
        {status === "done" ? <Badge variant="secondary">Done</Badge> : null}
      </div>
    </div>
  );
}

interface DetailItemProps {
  /** Sits at the item's right, beside its label and value. */
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  label: string;
}

/** One labelled value in the details grid: the label above, the value beneath. */
function DetailItem({ action, children, className, label }: DetailItemProps) {
  return (
    <div className={cn("flex min-w-0 items-start justify-between gap-3", className)}>
      <div className="flex min-w-0 flex-col gap-1">
        <dt className="text-muted-foreground text-xs">{label}</dt>
        <dd className="min-w-0 text-sm tabular-nums [overflow-wrap:anywhere]">{children}</dd>
      </div>
      {action}
    </div>
  );
}

interface EditedValueProps {
  detail: DaybookEntryDetail | undefined;
  editedAt: string;
}

/** The edit time, with who edited the entry on its own line once the detail read names them. */
function EditedValue({ detail, editedAt }: EditedValueProps) {
  return (
    <>
      <span className="block">{formatFactoryDateTime(editedAt)}</span>
      <DetailValue pending={detail === undefined}>
        {detail?.editedByName ? <span className="block">by {detail.editedByName}</span> : null}
      </DetailValue>
    </>
  );
}

interface ChangesToggleProps {
  /** The id of the panel the toggle opens. */
  controls: string;
  expanded: boolean;
  onToggle: () => void;
}

function ChangesToggle({ controls, expanded, onToggle }: ChangesToggleProps) {
  return (
    <Button
      aria-controls={expanded ? controls : undefined}
      aria-expanded={expanded}
      className="shrink-0"
      onClick={onToggle}
      size="sm"
      variant="ghost"
    >
      <HistoryIcon aria-hidden="true" data-icon="inline-start" />
      {expanded ? "Hide changes" : "Show changes"}
    </Button>
  );
}

/** The entry's own content, its authorship and its edit history. */
export function DaybookEntryContent({
  detail,
  doneAt,
  entry,
  earlierOpen,
  isAdmin,
  onToggleEarlier,
  status,
}: DaybookEntryContentProps) {
  const panelId = useId();
  const previous = detail?.previousRevision ?? null;
  // What the last edit changed: the version before it, against the current content. No rows, no toggle.
  const changes = detail && previous ? describeChanges(previous, detail) : [];
  const showChanges = changes.length > 0;
  // An edited entry has an earlier version, which the row shows before the detail says what it is.
  const previousPending = detail === undefined && entry.contentRevision > 1;
  const changesToggle = showChanges ? (
    <ChangesToggle controls={panelId} expanded={earlierOpen} onToggle={onToggleEarlier} />
  ) : null;
  const pendingToggle = previousPending ? <Skeleton className="h-7 w-28" /> : null;
  return (
    <>
      <div className="flex flex-col gap-4">
        <EntryAuthor detail={detail} entry={entry} status={status} />
        <RevisionContent revision={entry} />
      </div>
      <Separator />
      <div className="flex flex-col gap-3">
        <section aria-label="Entry">
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
            <DetailItem label="Reference">
              <span className="font-mono">{entry.code}</span>
            </DetailItem>
            <DetailItem label="Logged">{formatFactoryDateTime(entry.createdAt)}</DetailItem>
            {entry.editedAt === null ? null : (
              <DetailItem
                action={changesToggle ?? pendingToggle}
                className="col-span-2"
                label="Edited"
              >
                <EditedValue detail={detail} editedAt={entry.editedAt} />
              </DetailItem>
            )}
            {isAdmin && doneAt ? (
              <DetailItem label="Done">{formatFactoryDateTime(doneAt)}</DetailItem>
            ) : null}
          </dl>
        </section>
        {showChanges && earlierOpen ? (
          <div className="flex flex-col gap-4 border bg-muted/40 p-3" id={panelId}>
            <DaybookChangeRows
              changes={changes}
              currentPhotos={detail?.photos ?? []}
              earlierPhotos={previous?.photos ?? []}
            />
          </div>
        ) : null}
      </div>
    </>
  );
}
