import type { ReactNode } from "react";

interface DaybookEntryBodyProps {
  /** The description's words; `null` when there is no description to show. */
  description: ReactNode | null;
  /** The particulars' words, set as the entry's title. */
  particulars: ReactNode;
  /** The photos, after the text. */
  photos: ReactNode;
}

/**
 * The entry's own content: the particulars as its title, the description below it, then the photos. The
 * title is set at 16px on a phone too, where the sheet's own heading rule would otherwise enlarge it. The
 * change panel renders through this as well, so a changed entry reads the way the entry does.
 */
export function DaybookEntryBody({ description, particulars, photos }: DaybookEntryBodyProps) {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-1.5">
        <h3 className="!text-base font-medium leading-6 [overflow-wrap:anywhere]">{particulars}</h3>
        {description === null ? null : (
          <p className="whitespace-pre-line text-foreground/80 text-sm leading-6 [overflow-wrap:anywhere]">
            {description}
          </p>
        )}
      </div>
      {photos}
    </div>
  );
}
