import { PlusIcon, Trash2Icon } from "lucide-react";
import { type ChangeEvent, type MouseEvent, useCallback, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import type { FactoryDraft } from "@/lib/factory/factory-operations";
import { pluralize } from "@/utils/pluralize";

interface SawingRangesProps {
  draft: FactoryDraft;
  idealOutput: number;
  onChange: (draft: FactoryDraft) => void;
}

export function SawingRanges({ draft, idealOutput, onChange }: SawingRangesProps) {
  const ranges = draft.sawingRanges?.length
    ? draft.sawingRanges
    : [
        {
          from: "1",
          length: draft.values.length || "",
          to: draft.values.count || "",
          width: draft.values.width || "",
        },
      ];
  // Each row is addressed by one of these ids so a removal keeps the row's inputs, focus and
  // label association. They stay out of the draft: the saved range objects keep their shape.
  const idSequence = useRef(0);
  const nextRowId = useCallback(() => {
    idSequence.current += 1;
    return `range-${idSequence.current}`;
  }, []);
  const [rowIds, setRowIds] = useState<string[]>(() => ranges.map(() => nextRowId()));
  // Ranges replaced from outside (a resumed draft or an edit load) carry no ids; a different
  // count means these ids no longer describe the rows, so the whole set is regenerated.
  const ids = rowIds.length === ranges.length ? rowIds : ranges.map(() => nextRowId());
  if (ids !== rowIds) setRowIds(ids);
  const setRanges = useCallback(
    (next: NonNullable<FactoryDraft["sawingRanges"]>) => {
      const normalized = next.map((range, index) => {
        const previousTo = next[index - 1]?.to;
        const from = previousTo ? String(Number(previousTo) + 1) : "";
        return { ...range, from: index === 0 ? "1" : from };
      });
      onChange({
        ...draft,
        sawingRanges: normalized,
        values: {
          ...draft.values,
          count: normalized.at(-1)?.to ?? "",
          length: normalized[0]?.length ?? "",
          width: normalized[0]?.width ?? "",
        },
      });
    },
    [draft, onChange]
  );
  const addRange = useCallback(() => {
    const id = nextRowId();
    setRowIds((current) => [...current, id]);
    setRanges([
      ...ranges,
      {
        from: String(Number(ranges.at(-1)?.to || 0) + 1),
        length: ranges.at(-1)?.length ?? "",
        to: "",
        width: ranges.at(-1)?.width ?? "",
      },
    ]);
  }, [ranges, setRanges, nextRowId]);
  const removeRange = useCallback(
    (event: MouseEvent<HTMLButtonElement>) => {
      const index = Number(event.currentTarget.dataset.index);
      setRowIds((current) => current.filter((_, position) => position !== index));
      setRanges(ranges.filter((_, position) => position !== index));
    },
    [ranges, setRanges]
  );
  const changeRange = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      const index = Number(event.currentTarget.dataset.index);
      const { key } = event.currentTarget.dataset;
      const { value } = event.currentTarget;
      setRanges(
        ranges.map((item, position) =>
          position === index && key ? { ...item, [key]: value } : item
        )
      );
    },
    [ranges, setRanges]
  );
  return (
    <FieldSet>
      <FieldLegend>Slab dimension ranges</FieldLegend>
      <FieldGroup>
        {ranges.map((range, index) => (
          <div
            className="grid items-end gap-3 rounded-md border p-4 sm:grid-cols-[repeat(4,minmax(0,1fr))_auto]"
            key={ids[index]}
          >
            {(
              [
                ["from", "From slab"],
                ["to", "To slab"],
                ["length", "Slab length (in)"],
                ["width", "Slab height (in)"],
              ] as const
            ).map(([key, label]) => (
              <Field key={key}>
                <FieldLabel htmlFor={`${ids[index]}-${key}`}>{label}</FieldLabel>
                <Input
                  data-index={index}
                  data-key={key}
                  id={`${ids[index]}-${key}`}
                  inputMode={key === "from" || key === "to" ? "numeric" : "decimal"}
                  min="0"
                  onChange={changeRange}
                  readOnly={key === "from"}
                  step={key === "from" || key === "to" ? "1" : "any"}
                  type="number"
                  value={range[key]}
                />
              </Field>
            ))}
            <Button
              aria-label={`Remove range ${index + 1}`}
              data-index={index}
              disabled={ranges.length === 1}
              onClick={removeRange}
              size="icon"
              type="button"
              variant="ghost"
            >
              <Trash2Icon />
            </Button>
          </div>
        ))}
        <FieldDescription>Ideal output: {pluralize(idealOutput, "slab")}.</FieldDescription>
        <div className="flex flex-wrap gap-2">
          <Button
            disabled={
              !(
                ranges.at(-1)?.to &&
                ranges.at(-1)?.from &&
                Number.isInteger(Number(ranges.at(-1)?.to))
              ) || Number(ranges.at(-1)?.to) < Number(ranges.at(-1)?.from)
            }
            onClick={addRange}
            type="button"
            variant="outline"
          >
            <PlusIcon data-icon="inline-start" /> Add range
          </Button>
        </div>
      </FieldGroup>
    </FieldSet>
  );
}
