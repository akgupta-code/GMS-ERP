"use client";

import { cn } from "cn";
import { PlusIcon, XIcon } from "lucide-react";
import Image from "next/image";
import { type ReactNode, useCallback, useState } from "react";
import { DaybookPhotoDialog } from "@/components/modals/daybook-photo-dialog";
import { DaybookEntryBody } from "@/components/sheets/daybook-entry-body";
import { Badge } from "@/components/ui/badge";
import {
  type DaybookContent,
  type DaybookPhotoMark,
  type DaybookPhotoView,
  daybookPhotoMarks,
} from "@/lib/daybook/changes";
import { type WordDiffRun, wordDiff } from "@/lib/daybook/word-diff";
import type { DaybookPhoto } from "@/types/daybook";

/** Removed words: struck through on the destructive tint. */
const REMOVED_MARK =
  "rounded-sm bg-destructive/10 px-0.5 text-destructive line-through decoration-destructive/50 dark:bg-destructive/15";
/** Added words: the app's success tint, with no underline, so the highlight carries the change. */
const ADDED_MARK = "rounded-sm bg-success/20 px-0.5 text-foreground no-underline";
/** A removed type, as the entry's type badge, struck through on the destructive tint. */
const REMOVED_BADGE =
  "bg-destructive/10 text-destructive line-through decoration-destructive/50 dark:bg-destructive/15";
/** An added type, as the entry's type badge, on the success tint. */
const ADDED_BADGE = "bg-success/20 text-foreground";
const PHOTO_MARK_CLASS: Record<DaybookPhotoMark, string> = {
  added: "ring-2 ring-success ring-inset",
  kept: "",
  removed: "opacity-50 grayscale",
};

/** Each run with the offset it starts at, as a stable React key. */
function keyedRuns(runs: WordDiffRun[]): { key: string; run: WordDiffRun }[] {
  let offset = 0;
  return runs.map((run) => {
    const item = { key: `${offset}:${run.kind}`, run };
    offset += run.text.length;
    return item;
  });
}

function InlineRun({ run }: { run: WordDiffRun }) {
  if (run.kind === "removed") {
    return (
      <del className={REMOVED_MARK}>
        <span className="sr-only">removed: </span>
        {run.text}
      </del>
    );
  }
  if (run.kind === "added") {
    return (
      <ins className={ADDED_MARK}>
        <span className="sr-only">added: </span>
        {run.text}
      </ins>
    );
  }
  return <>{run.text}</>;
}

interface InlineTextProps {
  after: string;
  before: string;
}

/**
 * One text of the entry with its edits in place: unchanged words plain, removed words struck through,
 * added words highlighted. A rewrite has no word match, so the old text shows struck through, then the new.
 */
function InlineText({ after, before }: InlineTextProps): ReactNode {
  const runs = wordDiff(before, after) ?? [
    ...(before === "" ? [] : [{ kind: "removed" as const, text: before }]),
    ...(after === "" ? [] : [{ kind: "added" as const, text: after }]),
  ];
  return keyedRuns(runs).map(({ key, run }) => <InlineRun key={key} run={run} />);
}

/** The entry's type as its badge: the earlier type struck through, then the current type. Nothing when it did not change. */
function TypeChange({ current, earlier }: { current: DaybookContent; earlier: DaybookContent }) {
  if (earlier.typeKey === current.typeKey) return null;
  return (
    <div className="flex flex-wrap items-center gap-2">
      <del>
        <Badge className={REMOVED_BADGE} variant="secondary">
          <span className="sr-only">removed: </span>
          {earlier.typeLabel}
        </Badge>
      </del>
      <ins>
        <Badge className={ADDED_BADGE} variant="secondary">
          <span className="sr-only">added: </span>
          {current.typeLabel}
        </Badge>
      </ins>
    </div>
  );
}

/** The screen reader's words for one photo, with its place now and before. */
function photoLabel(view: DaybookPhotoView): string {
  if (view.mark === "removed") return `Removed photo, was ${view.wasPosition ?? ""}`;
  if (view.mark === "added") return `Added photo ${view.position ?? ""}`;
  const place = `Photo ${view.position ?? ""}`;
  return view.moved ? `${place}, moved from ${view.wasPosition ?? ""}` : place;
}

interface PhotoTileProps {
  onOpen: (photo: DaybookPhoto) => void;
  view: DaybookPhotoView;
}

/**
 * One photo at the entry strip's thumbnail size. An added photo gets a success ring and plus; a removed
 * one is dimmed with a cross; a moved one shows its earlier place.
 */
function PhotoTile({ onOpen, view }: PhotoTileProps) {
  const [unavailable, setUnavailable] = useState(false);
  const open = useCallback(() => onOpen(view.photo), [onOpen, view.photo]);
  const fail = useCallback(() => setUnavailable(true), []);
  const frame = cn(
    "relative block aspect-square w-16 overflow-hidden border bg-muted",
    PHOTO_MARK_CLASS[view.mark]
  );
  // A file that cannot be shown (purged from storage, say) keeps its badge on a neutral tile.
  const picture = unavailable ? null : (
    <Image
      alt=""
      className="size-full object-cover"
      height={64}
      onError={fail}
      src={view.photo.url}
      unoptimized
      width={64}
    />
  );
  const badges = (
    <>
      {view.mark === "added" ? (
        <span
          aria-hidden="true"
          className="absolute top-0 right-0 flex size-4 items-center justify-center bg-success text-background"
        >
          <PlusIcon className="size-3" />
        </span>
      ) : null}
      {view.mark === "removed" ? (
        <span
          aria-hidden="true"
          className="absolute top-0 right-0 flex size-4 items-center justify-center bg-destructive text-background"
        >
          <XIcon className="size-3" />
        </span>
      ) : null}
      {view.moved && view.wasPosition !== null ? (
        <span
          aria-hidden="true"
          className="absolute bottom-0 left-0 bg-background/90 px-1 text-[11px] text-muted-foreground leading-4"
        >
          was {view.wasPosition}
        </span>
      ) : null}
    </>
  );
  if (unavailable) {
    return (
      <span className={frame}>
        {badges}
        <span className="sr-only">{`${photoLabel(view)}, photo not available`}</span>
      </span>
    );
  }
  return (
    <button className={frame} onClick={open} type="button">
      {picture}
      {badges}
      <span className="sr-only">{photoLabel(view)}</span>
    </button>
  );
}

/**
 * The entry's photos as the strip shows them, the current ones in their order, then the removed ones.
 * A tap opens the photo at full size, as the strip does.
 */
function PhotoDiff({ current, earlier }: { current: DaybookPhoto[]; earlier: DaybookPhoto[] }) {
  const [viewing, setViewing] = useState<DaybookPhoto | null>(null);
  const closeViewer = useCallback((open: boolean) => {
    if (!open) setViewing(null);
  }, []);
  const views = daybookPhotoMarks(earlier, current);
  if (views.length === 0) return null;
  return (
    <>
      <ul aria-label="Photos" className="flex flex-wrap gap-2">
        {views.map((view) => (
          <li key={`${view.mark}:${view.photo.storagePath}`}>
            <PhotoTile onOpen={setViewing} view={view} />
          </li>
        ))}
      </ul>
      <DaybookPhotoDialog onOpenChange={closeViewer} photo={viewing} />
    </>
  );
}

interface DaybookChangeRowsProps {
  /** The entry as it stands now. */
  current: DaybookContent;
  /** The content the change is measured from: the version before the last edit, or the one last viewed. */
  earlier: DaybookContent;
}

/**
 * The entry as it reads, with the edits marked in place: the type badge when it changed, then the
 * particulars and the description with their words struck through or highlighted, then the photos with
 * their badges. The changed-after-view warning and the change panel both render this.
 */
export function DaybookChangeRows({ current, earlier }: DaybookChangeRowsProps) {
  const hasDescription = current.description !== "" || earlier.description !== "";
  return (
    <div className="flex min-w-0 flex-col gap-3">
      <TypeChange current={current} earlier={earlier} />
      <DaybookEntryBody
        description={
          hasDescription ? (
            <InlineText after={current.description} before={earlier.description} />
          ) : null
        }
        particulars={<InlineText after={current.particulars} before={earlier.particulars} />}
        photos={<PhotoDiff current={current.photos} earlier={earlier.photos} />}
      />
    </div>
  );
}
