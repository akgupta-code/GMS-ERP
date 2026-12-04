"use client";

import { cn } from "cn";
import { type ReactNode, useCallback } from "react";
import { DaybookPhotoStrip } from "@/components/sheets/daybook-photo-strip";
import { Avatar, AvatarBadge, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { DaybookDayHeading } from "@/components/workspaces/daybook/daybook-day-heading";
import {
  type DaybookMarker,
  type DaybookViewState,
  daybookEntryMarkers,
  daybookViewState,
} from "@/components/workspaces/daybook/daybook-entry-markers";
import { formatFactoryTime } from "@/lib/daybook/factory-time";
import type { DaybookDayGroup } from "@/lib/daybook/group-entries";
import { initialsOf } from "@/lib/daybook/initials";
import { daybookTypeIcon } from "@/lib/daybook/type-icons";
import type { DaybookEntry } from "@/types/daybook";

export interface DaybookTimelineProps<T extends DaybookEntry = DaybookEntry> {
  /** The entry the sheet shows, or the keyboard's highlight. */
  activeEntryId: string | null;
  groups: DaybookDayGroup<T>[];
  isAdmin: boolean;
  onOpenEntry: (entry: T) => void;
  /** The action beside an entry's open target: Done on the feed, Reopen in History. Never nested in it. */
  renderAction?: (entry: T) => ReactNode;
  /** A line under an entry's content, outside its open target: History's done time. */
  renderFooter?: (entry: T) => ReactNode;
  /** The time a row shows. Defaults to when the entry was logged. */
  timeOf?: (entry: T) => string;
}

/**
 * The node and its icon are monochrome: the icon takes the text colour and the node a muted fill, so
 * colour is left to state (the admin's new dot and the Changed badge). Seen entries are muted.
 */
const NODE_CLASS = "absolute inset-0 rounded-full border bg-muted";

/**
 * The text on an entry's card. Others' cards sit on the card colour, where muted text reaches 4.97:1
 * (light) and 6.75:1 (dark). The viewer's own cards carry a primary tint, where muted text drops to
 * 4.10:1, so their secondary text uses the foreground at 70% (7.06:1 and 8.71:1).
 */
function secondaryText(isOwn: boolean): string {
  return isOwn ? "text-foreground/70" : "text-muted-foreground";
}

/**
 * A title's weight and colour follow its view state. Unread is the heaviest. Seen is regular weight
 * at the foreground at 80%, which reaches 11.3:1 (light) and 11.1:1 (dark) on the card, and 10.2:1
 * and 11.8:1 on the own tint, so it clears 4.5:1 on every surface. Neutral entries sit between.
 */
function titleClass(view: DaybookViewState): string {
  if (view.isUnread) return "font-semibold text-foreground";
  if (view.isSeen) return "font-normal text-foreground/80";
  return "font-medium text-foreground";
}

interface EntryHeaderProps {
  entry: DaybookEntry;
  isSeen: boolean;
  time: string;
}

/**
 * The card's first line: the author with an avatar, then the type. On a phone the time follows the
 * name, after a separator; own entries show the time alone, since their tint already marks them.
 */
function EntryHeader({ entry, isSeen, time }: EntryHeaderProps) {
  const { isOwn } = entry;
  const secondary = secondaryText(isOwn);
  return (
    <span className="flex min-h-6 min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
      {isOwn ? (
        <span className="sr-only">Your entry</span>
      ) : (
        <>
          <Avatar aria-hidden="true" size="sm">
            <AvatarFallback>{initialsOf(entry.authorName)}</AvatarFallback>
          </Avatar>
          <span
            className={cn(
              "min-w-0 font-medium text-sm leading-5 [overflow-wrap:anywhere]",
              // Read names keep the secondary colour; unread and neutral names are foreground.
              isSeen ? secondary : "text-foreground"
            )}
          >
            {entry.authorName}
          </span>
        </>
      )}
      <span className="inline-flex items-center gap-x-2 md:hidden">
        {isOwn ? null : (
          <span aria-hidden="true" className={secondary}>
            ·
          </span>
        )}
        <time className={cn("font-mono text-xs tabular-nums", secondary)} dateTime={time}>
          {formatFactoryTime(time)}
        </time>
      </span>
      <Badge variant="secondary">{entry.typeLabel}</Badge>
    </span>
  );
}

interface TimelineEntryProps<T extends DaybookEntry> {
  action: ReactNode;
  entry: T;
  footer: ReactNode;
  isActive: boolean;
  isAdmin: boolean;
  /** The first entry of its day starts the line at its node, so no stub shows above the first icon. */
  isFirst: boolean;
  /** The last entry of its day stops the line at its node, so the line does not run into the next heading. */
  isLast: boolean;
  onOpenEntry: (entry: T) => void;
  time: string;
}

/**
 * One entry as a row: a type node on the line, then the card. The card's header names the author
 * and the type, its footer row carries the code and status markers, and the photos sit between. The
 * action sits at the card's right: on a phone on the footer row, at the bottom; from md beside the
 * title. On a phone the card takes the full width beside the node; viewers' own cards align right with the tint.
 * From the desktop breakpoint the time has its own column, and the card sits in the left lane when
 * someone else wrote it and in the right lane when it is the viewer's own.
 *
 * Offsets: the card has a 1px border and 12px top padding, so its header row (24px, the avatar's size,
 * kept on own entries too) centres at 25px. The time and the 32px node are set to centre on that line.
 */
function TimelineEntry<T extends DaybookEntry>({
  action,
  entry,
  footer,
  isActive,
  isAdmin,
  isFirst,
  isLast,
  onOpenEntry,
  time,
}: TimelineEntryProps<T>) {
  const TypeIcon = daybookTypeIcon(entry.typeKey);
  const view = daybookViewState(entry, isAdmin);
  const { isNew, isSeen, isUnread } = view;
  const open = useCallback(() => onOpenEntry(entry), [entry, onOpenEntry]);
  const { isOwn } = entry;
  const secondary = secondaryText(isOwn);
  // The footer row: the code first, then the status markers, then the caller's footer (History's done time).
  const footerItems: DaybookMarker[] = [
    {
      id: "code",
      node: <span className="font-mono tabular-nums [overflow-wrap:anywhere]">{entry.code}</span>,
    },
    ...daybookEntryMarkers(entry, isAdmin),
  ];
  return (
    <li className="grid grid-cols-[2rem_minmax(0,1fr)] gap-x-2 md:grid-cols-[4rem_2rem_minmax(0,1fr)_minmax(0,1fr)] md:gap-x-3">
      <time
        className="hidden whitespace-nowrap pt-[15px] text-right font-mono text-muted-foreground text-xs tabular-nums leading-5 md:col-start-1 md:block"
        dateTime={time}
      >
        {formatFactoryTime(time)}
      </time>
      <div aria-hidden="true" className="relative flex justify-center pt-[9px] md:col-start-2">
        {isFirst && isLast ? null : (
          <span
            className={cn(
              "absolute left-1/2 w-px -translate-x-1/2 bg-border",
              isFirst ? "top-[25px]" : "top-0",
              isLast ? "h-[25px]" : "bottom-0"
            )}
          />
        )}
        <span className="relative z-10 flex size-8 items-center justify-center rounded-full bg-card">
          <span className={NODE_CLASS} />
          <TypeIcon
            className={cn("relative size-4", isSeen ? "text-muted-foreground" : "text-foreground")}
          />
          {isNew ? (
            <AvatarBadge className="size-2.5">
              <span className="sr-only">New</span>
            </AvatarBadge>
          ) : null}
        </span>
      </div>
      <div
        className={cn(
          "min-w-0 pb-5 md:pb-3",
          isOwn
            ? "ml-auto max-w-[90%] md:col-start-4 md:m-0 md:max-w-none"
            : "md:col-start-3 md:m-0"
        )}
      >
        <article
          className={cn(
            "relative grid min-w-0 grid-cols-[minmax(0,1fr)_auto] gap-x-2 gap-y-3 border px-4 py-3 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring",
            isOwn ? "border-primary/20 bg-primary/10" : "bg-card",
            isActive && "ring-2 ring-ring"
          )}
        >
          {/* The card is one grid. On a phone the action shares the footer row, right-aligned and last,
              by CSS order; from md it sits beside the open target, top-right. The DOM order is the same on
              both, so keyboard order is unchanged, and the action is a sibling of the open target, never nested. */}
          <button
            aria-current={isActive ? "true" : undefined}
            className="col-span-full flex min-w-0 flex-col gap-2 text-left outline-none after:absolute after:inset-0 md:col-span-1"
            data-daybook-entry-id={entry.id}
            onClick={open}
            type="button"
          >
            <EntryHeader entry={entry} isSeen={isSeen} time={time} />
            <span className="flex min-w-0 flex-col gap-1.5">
              <span
                className={cn("block text-sm leading-5 [overflow-wrap:anywhere]", titleClass(view))}
              >
                {entry.particulars}
              </span>
              {entry.description ? (
                <span
                  className={cn(
                    "line-clamp-2 block whitespace-pre-line text-sm leading-5 [overflow-wrap:anywhere]",
                    // Unread descriptions step up to the foreground at 80%, above the secondary text.
                    isUnread ? "text-foreground/80" : secondary
                  )}
                >
                  {entry.description}
                </span>
              ) : null}
            </span>
          </button>
          {action ? (
            <div className="order-last col-start-2 flex self-center md:order-none md:col-start-2 md:row-start-1 md:self-start">
              {action}
            </div>
          ) : null}
          {entry.photos.length > 0 ? (
            <div className="relative z-10 col-span-full">
              <DaybookPhotoStrip photos={entry.photos} />
            </div>
          ) : null}
          <div
            className={cn(
              "col-start-1 flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 self-center text-xs leading-4 md:col-span-full",
              secondary
            )}
          >
            {footerItems.map((item) => (
              <span className="inline-flex items-center" key={item.id}>
                {item.node}
              </span>
            ))}
            {footer ? <span className="inline-flex items-center">{footer}</span> : null}
          </div>
        </article>
      </div>
    </li>
  );
}

/**
 * The entry list as one timeline, in day groups. Day headings stick under the app bar and break the
 * line. Each row's time is when the entry was logged, unless the caller orders its list by another
 * time, such as History's done time.
 */
export function DaybookTimeline<T extends DaybookEntry = DaybookEntry>({
  activeEntryId,
  groups,
  isAdmin,
  onOpenEntry,
  renderAction,
  renderFooter,
  timeOf,
}: DaybookTimelineProps<T>) {
  return (
    <div className="flex flex-col gap-6">
      {groups.map((group) => (
        <section aria-label={group.label} className="flex flex-col" key={group.key}>
          <DaybookDayHeading group={group} />
          <ul className="flex flex-col pt-1">
            {group.entries.map((entry, index) => (
              <TimelineEntry<T>
                action={renderAction?.(entry) ?? null}
                entry={entry}
                footer={renderFooter?.(entry) ?? null}
                isActive={entry.id === activeEntryId}
                isAdmin={isAdmin}
                isFirst={index === 0}
                isLast={index === group.entries.length - 1}
                key={entry.id}
                onOpenEntry={onOpenEntry}
                time={timeOf ? timeOf(entry) : entry.createdAt}
              />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
