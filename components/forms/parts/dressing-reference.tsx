import { FieldLegend, FieldSet } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import { getDressingInput, getRootBlockCode } from "@/lib/factory/dressing";
import { formatFactoryCode } from "@/lib/factory/factory-codes";
import {
  type FactoryDraft,
  type FactoryLine,
  type FactoryRecords,
  getReceivedBlockLine,
  receivedDimensionsText,
  receivedVolumeText,
} from "@/lib/factory/factory-operations";

interface DressingReferenceProps {
  draft: FactoryDraft;
  /** A picked source's rows are on the way; the values show a spinner instead of "Not measured". */
  loading?: boolean;
  records: FactoryRecords;
}

function DimensionValues({ line, loading }: { line: FactoryLine | undefined; loading: boolean }) {
  if (loading) {
    return (
      <>
        <dd className="font-medium tabular-nums">
          <Spinner aria-label="Loading source dimensions" className="size-3" />
        </dd>
        <dd className="text-muted-foreground text-xs tabular-nums">
          <Spinner aria-label="Loading source volume" className="size-3" />
        </dd>
      </>
    );
  }
  return (
    <>
      <dd className="font-medium tabular-nums">{receivedDimensionsText(line)}</dd>
      <dd className="text-muted-foreground text-xs tabular-nums">{receivedVolumeText(line)}</dd>
    </>
  );
}

export function DressingReference({ draft, loading = false, records }: DressingReferenceProps) {
  const root = getRootBlockCode(draft.values.block);
  const original = getReceivedBlockLine(root, records);
  const input = getDressingInput(draft, records);
  return (
    <FieldSet className="gap-2 border bg-card p-3">
      <FieldLegend className="mb-1">Dimensions</FieldLegend>
      <dl className="grid gap-3 text-sm sm:grid-cols-2">
        <div className="flex flex-col gap-0.5">
          <dt className="text-muted-foreground text-xs">
            Original block · {formatFactoryCode(root)}
          </dt>
          <DimensionValues line={original} loading={loading} />
        </div>
        {draft.inputDressingId ? (
          <div className="flex flex-col gap-0.5">
            <dt className="text-muted-foreground text-xs">
              Input piece · {formatFactoryCode(draft.values.block)}
            </dt>
            <DimensionValues line={input} loading={loading} />
          </div>
        ) : null}
      </dl>
    </FieldSet>
  );
}
