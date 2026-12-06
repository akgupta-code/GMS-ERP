"use client";

import { cn } from "cn";
import { HistoryIcon } from "lucide-react";
import { type ReactNode, useId } from "react";
import { DaybookChangeRows } from "@/components/sheets/daybook-change-rows";
import { DaybookEntryBody } from "@/components/sheets/daybook-entry-body";
import { DaybookPhotoStrip } from "@/components/sheets/daybook-photo-strip";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { formatFactoryDateTime } from "@/lib/daybook/factory-time";
import { initialsOf } from "@/lib/daybook/initials";
import type { DaybookSheetEntry } from "@/lib/daybook/sheet-entry";
import type { DaybookRevision } from "@/types/daybook";

interface DaybookEntryContentProps {
  /**
   * The version before the last edit, once read: `undefined` while it loads, `null` when there is none.
   * Read only when the panel is open.
   */
  earlier: DaybookRevision | null | undefined;
  /** Whether the entry has an earlier version to compare (it was edited). */
  earlierAvailable: boolean;
  /** Whether the change panel is open. The sheet owns it. */
  earlierOpen: boolean;
  entry: DaybookSheetEntry;
  isAdmin: boolean;
  /** A photo link that no longer loads: the sheet reads the entry again for fresh links. */
  onPhotoError: () => void;
  onToggleEarlier: () => void;
}

/** The author's name with an avatar, then the type and, once done, the Done badge at the right. */
function EntryAuthor({ entry }: { entry: DaybookSheetEntry }) {
  return (
    <div className="flex min-w-0 items-start gap-3">
      <Avatar aria-hidden="true">
        <AvatarFallback>{initialsOf(entry.authorName)}</AvatarFallback>
      </Avatar>
      <div className="flex min-w-0 flex-1 flex-col">
        <p className="font-medium text-sm [overflow-wrap:anywhere]">{entry.authorName}</p>
      </div>
      <div className="flex shrink-0 flex-wrap justify-end gap-2">
        <Badge variant="secondary">{entry.typeLabel}</Badge>
        {entry.status === "done" ? <Badge variant="secondary">Done</Badge> : null}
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

/** The panel while the earlier version loads: two short lines, in the panel's space. */
function EarlierSkeleton() {
  return (
    <div aria-busy="true" className="flex flex-col gap-2">
      <Skeleton className="h-5 w-3/4" />
      <Skeleton className="h-4 w-full" />
    </div>
  );
}

/** The entry's own content, its authorship and its edit history. Everything comes from the sheet's entry. */
export function DaybookEntryContent({
  earlier,
  earlierAvailable,
  earlierOpen,
  entry,
  isAdmin,
  onPhotoError,
  onToggleEarlier,
}: DaybookEntryContentProps) {
  const panelId = useId();
  return (
    <>
      <div className="flex flex-col gap-4">
        <EntryAuthor entry={entry} />
        <DaybookEntryBody
          description={entry.description ? entry.description : null}
          particulars={entry.particulars}
          photos={<DaybookPhotoStrip onImageError={onPhotoError} photos={entry.photos} />}
        />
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
                action={
                  earlierAvailable ? (
                    <ChangesToggle
                      controls={panelId}
                      expanded={earlierOpen}
                      onToggle={onToggleEarlier}
                    />
                  ) : null
                }
                className="col-span-2"
                label="Edited"
              >
                <span className="block">{formatFactoryDateTime(entry.editedAt)}</span>
              </DetailItem>
            )}
            {isAdmin && entry.doneAt ? (
              <DetailItem label="Done">{formatFactoryDateTime(entry.doneAt)}</DetailItem>
            ) : null}
          </dl>
        </section>
        {earlierOpen && earlierAvailable ? (
          <div className="flex flex-col gap-4 border bg-muted/40 p-3" id={panelId}>
            {earlier === undefined ? <EarlierSkeleton /> : null}
            {earlier ? <DaybookChangeRows current={entry} earlier={earlier} /> : null}
          </div>
        ) : null}
      </div>
    </>
  );
}
