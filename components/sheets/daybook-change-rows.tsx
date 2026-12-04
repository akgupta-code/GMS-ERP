"use client";

import { cn } from "cn";
import {
  AlignLeftIcon,
  ArrowDownIcon,
  ArrowRightIcon,
  ImageIcon,
  type LucideIcon,
  PlusIcon,
  TagIcon,
  TypeIcon,
  XIcon,
} from "lucide-react";
import Image from "next/image";
import { useCallback, useState } from "react";
import { DaybookPhotoDialog } from "@/components/modals/daybook-photo-dialog";
import { Badge } from "@/components/ui/badge";
import {
  type DaybookChange,
  type DaybookChangeField,
  type DaybookPhotoMark,
  daybookPhotoTiles,
} from "@/lib/daybook/changes";
import { daybookTypeIcon } from "@/lib/daybook/type-icons";
import { type WordDiffRun, wordDiff } from "@/lib/daybook/word-diff";
import type { DaybookPhoto } from "@/types/daybook";

const FIELD_LABELS: Record<DaybookChangeField, string> = {
  description: "Description",
  particulars: "Particulars",
  photos: "Photos",
  type: "Type",
};

const FIELD_ICONS: Record<DaybookChangeField, LucideIcon> = {
  description: AlignLeftIcon,
  particulars: TypeIcon,
  photos: ImageIcon,
  type: TagIcon,
};

const CARD = "flex min-w-0 flex-col gap-2 border p-3 text-sm";
/** The earlier text sits on a dashed, muted card, so it reads as set aside. */
const BEFORE_CARD = `${CARD} border-dashed bg-muted/30 text-muted-foreground`;
/** The current text sits on the primary-tinted card, so it reads as the live version. */
const AFTER_CARD = `${CARD} border-primary/40 bg-primary/5 text-foreground`;
const CORNER_LABEL = "text-[11px] text-muted-foreground uppercase tracking-wide";
/** Removed words: struck through on the destructive tint. */
const REMOVED_MARK =
  "rounded-sm bg-destructive/15 px-0.5 text-destructive line-through decoration-destructive/50";
/** Added words: the app's success tint, with no underline, so the highlight carries the change. */
const ADDED_MARK = "rounded-sm bg-success/20 px-0.5 text-foreground no-underline";
/** A type label may be long, so its badge wraps where the Badge's default would clip it. */
const TYPE_BADGE = "h-auto max-w-full whitespace-normal py-0.5 text-left [overflow-wrap:anywhere]";
const PHOTO_MARK_CLASS: Record<DaybookPhotoMark, string> = {
  added: "ring-2 ring-success ring-inset",
  kept: "",
  removed: "opacity-50 grayscale",
};
const PHOTO_MARK_LABEL: Record<DaybookPhotoMark, string> = {
  added: "Added photo",
  kept: "Photo",
  removed: "Removed photo",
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

function CardRun({ run }: { run: WordDiffRun }) {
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

interface CardTextProps {
  runs: WordDiffRun[] | null;
  side: "after" | "before";
  text: string;
}

/**
 * One side of a text change. The earlier card shows its own words and the words removed from them;
 * the current card shows its own words and the words added. A rewrite has no highlight at all.
 */
function CardText({ runs, side, text }: CardTextProps) {
  if (runs === null) return text;
  const visible = runs.filter((run) =>
    side === "before" ? run.kind !== "added" : run.kind !== "removed"
  );
  return keyedRuns(visible).map(({ key, run }) => <CardRun key={key} run={run} />);
}

interface TextCardProps extends CardTextProps {
  label: string;
}

function TextCard({ label, runs, side, text }: TextCardProps) {
  return (
    <div className={side === "before" ? BEFORE_CARD : AFTER_CARD}>
      <span className={CORNER_LABEL}>{label}</span>
      <p className="whitespace-pre-line leading-6 [overflow-wrap:anywhere]">
        {text === "" ? (
          <span className="text-muted-foreground">—</span>
        ) : (
          <CardText runs={runs} side={side} text={text} />
        )}
      </p>
    </div>
  );
}

/** A particulars or description change: the earlier and current texts as two cards, side by side. */
function TextChange({ change }: { change: DaybookChange }) {
  const runs = wordDiff(change.before, change.after);
  return (
    <div className="flex min-w-0 flex-col gap-2 sm:grid sm:grid-cols-2 sm:items-stretch">
      <TextCard label="Before" runs={runs} side="before" text={change.before} />
      <ArrowDownIcon
        aria-hidden="true"
        className="mx-auto size-3.5 text-muted-foreground sm:hidden"
      />
      <TextCard label="Now" runs={runs} side="after" text={change.after} />
    </div>
  );
}

/** A type change: the earlier type struck through, an arrow, then the current type, each with its icon. */
function TypeChange({ change }: { change: DaybookChange }) {
  const BeforeIcon = daybookTypeIcon(change.beforeTypeKey ?? "");
  const AfterIcon = daybookTypeIcon(change.afterTypeKey ?? "");
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-2">
      <Badge className={cn(TYPE_BADGE, "text-muted-foreground line-through")} variant="outline">
        <BeforeIcon aria-hidden="true" />
        <span className="sr-only">Before: </span>
        {change.before}
      </Badge>
      <ArrowRightIcon aria-hidden="true" className="size-3 shrink-0 text-muted-foreground" />
      <Badge className={TYPE_BADGE} variant="secondary">
        <AfterIcon aria-hidden="true" />
        <span className="sr-only">Now: </span>
        {change.after}
      </Badge>
    </div>
  );
}

interface PhotoTileProps {
  mark: DaybookPhotoMark;
  onOpen: (photo: DaybookPhoto) => void;
  photo: DaybookPhoto;
}

/** One photo at the strip's thumbnail size. An added photo gets a success ring and plus; a removed one is dimmed with a cross. */
function PhotoTile({ mark, onOpen, photo }: PhotoTileProps) {
  const open = useCallback(() => onOpen(photo), [onOpen, photo]);
  return (
    <button
      className={cn(
        "relative block aspect-square w-16 overflow-hidden border bg-muted",
        PHOTO_MARK_CLASS[mark]
      )}
      onClick={open}
      type="button"
    >
      <Image
        alt=""
        className="size-full object-cover"
        height={64}
        src={photo.url}
        unoptimized
        width={64}
      />
      {mark === "kept" ? null : (
        <span
          className={cn(
            "absolute top-0 right-0 flex size-4 items-center justify-center",
            mark === "added" ? "bg-success text-background" : "bg-destructive text-background"
          )}
        >
          {mark === "added" ? <PlusIcon aria-hidden="true" className="size-3" /> : null}
          {mark === "removed" ? <XIcon aria-hidden="true" className="size-3" /> : null}
        </span>
      )}
      <span className="sr-only">{PHOTO_MARK_LABEL[mark]}</span>
    </button>
  );
}

/**
 * The entry's photos as one grid: the current photos, with the added ones marked, then the removed
 * ones, dimmed. A tap opens the photo at full size, as the strip does.
 */
function PhotoChange({
  currentPhotos,
  earlierPhotos,
}: {
  currentPhotos: DaybookPhoto[];
  earlierPhotos: DaybookPhoto[];
}) {
  const tiles = daybookPhotoTiles(earlierPhotos, currentPhotos);
  const [viewing, setViewing] = useState<DaybookPhoto | null>(null);
  const closeViewer = useCallback((open: boolean) => {
    if (!open) setViewing(null);
  }, []);
  return (
    <>
      <ul className="flex flex-wrap gap-2">
        {tiles.map((tile) => (
          <li key={`${tile.mark}:${tile.photo.storagePath}`}>
            <PhotoTile mark={tile.mark} onOpen={setViewing} photo={tile.photo} />
          </li>
        ))}
      </ul>
      <DaybookPhotoDialog onOpenChange={closeViewer} photo={viewing} />
    </>
  );
}

interface ChangeValueProps {
  change: DaybookChange;
  currentPhotos: DaybookPhoto[];
  earlierPhotos: DaybookPhoto[];
}

function ChangeValue({ change, currentPhotos, earlierPhotos }: ChangeValueProps) {
  if (change.field === "type") return <TypeChange change={change} />;
  if (change.field === "photos") {
    return <PhotoChange currentPhotos={currentPhotos} earlierPhotos={earlierPhotos} />;
  }
  return <TextChange change={change} />;
}

interface DaybookChangeRowsProps {
  changes: DaybookChange[];
  /** The photos the entry holds now. */
  currentPhotos: DaybookPhoto[];
  /** The photos the earlier content carried. */
  earlierPhotos: DaybookPhoto[];
}

/**
 * What changed between two versions of an entry, one row per field: the field's icon and label, then
 * its before and after. The changed-after-view warning and the change panel both render these rows.
 */
export function DaybookChangeRows({
  changes,
  currentPhotos,
  earlierPhotos,
}: DaybookChangeRowsProps) {
  return (
    <dl className="flex min-w-0 flex-col gap-4">
      {changes.map((change) => {
        const FieldIcon = FIELD_ICONS[change.field];
        return (
          <div className="flex min-w-0 flex-col gap-2" key={change.field}>
            <dt className="flex items-center gap-1.5 font-medium text-muted-foreground text-xs">
              <FieldIcon aria-hidden="true" className="size-3.5" />
              {FIELD_LABELS[change.field]}
            </dt>
            <dd className="min-w-0">
              <ChangeValue
                change={change}
                currentPhotos={currentPhotos}
                earlierPhotos={earlierPhotos}
              />
            </dd>
          </div>
        );
      })}
    </dl>
  );
}
