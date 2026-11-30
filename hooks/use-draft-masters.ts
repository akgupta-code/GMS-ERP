"use client";

import { useMemo } from "react";
import { useSessionUserId } from "@/components/providers/session-user-provider";
import { QUARRY_OPENING_BLOCK_NUMBER_KEY, QUARRY_OPENING_BLOCK_YEAR_KEY } from "@/constants/block-numbering";
import type { FactorySectionId } from "@/lib/factory/data";
import type { FactoryDraft } from "@/lib/factory/factory-operations";
import {
  createEmptyMasterData,
  type MasterData,
  type MasterRecord,
} from "@/lib/masters/master-data";
import { useDeliveryCharge } from "@/queries/master-values/use-delivery-charge";
import { useMasterRates } from "@/queries/master-values/use-master-rates";
import { useQuarryColours } from "@/queries/master-values/use-quarry-colours";
import type { FactoryFormQuarry } from "@/types/factory-form-context";
import type { MasterRate, MasterRateIds } from "@/types/master-value";

/** The master ids one draft names, grouped by the kind `master_rates` reads. */
function draftRateIds(section: FactorySectionId, draft: FactoryDraft | undefined): MasterRateIds {
  const dressing = new Set<string>();
  const sawing = new Set<string>();
  const lines = new Set<string>();
  const consumables = new Set<string>();
  if (draft) {
    if (section === "pieces") {
      for (const cut of draft.cuts ?? []) {
        if (cut.values.machine) dressing.add(cut.values.machine);
      }
      if (dressing.size === 0 && draft.values.machine) dressing.add(draft.values.machine);
    } else if (section === "sawing" && draft.values.machine) {
      sawing.add(draft.values.machine);
    } else if (section === "processing" && draft.values.machine) {
      lines.add(draft.values.machine);
    }
    if (section === "processing") {
      for (const line of draft.lines) {
        if (line.values.item) consumables.add(line.values.item);
      }
    }
  }
  return {
    consumables: [...consumables],
    dressing: [...dressing],
    lines: [...lines],
    sawing: [...sawing],
  };
}

/** One rate row in the `MasterData` shape the shared helpers already read. */
function rateRecord(rate: MasterRate): MasterRecord {
  if (rate.kind === "dressing") {
    return {
      id: rate.id,
      values: { name: rate.name, ...(rate.rate === null ? {} : { rate: rate.rate }) },
    };
  }
  if (rate.kind === "sawing") {
    return {
      id: rate.id,
      values: { name: rate.name, ...(rate.rate === null ? {} : { area: rate.rate }) },
    };
  }
  if (rate.kind === "processing") {
    return { id: rate.id, values: { name: rate.name } };
  }
  return {
    id: rate.id,
    values: {
      name: rate.name,
      ...(rate.unit === null ? {} : { unit: rate.unit }),
      ...(rate.rate === null ? {} : { rate: rate.rate }),
    },
  };
}

function quarryRecord(quarry: FactoryFormQuarry): MasterRecord {
  return {
    id: quarry.quarryId,
    values: {
      abbreviation: quarry.abbreviation,
      ...(quarry.openingNumber === null
        ? {}
        : { [QUARRY_OPENING_BLOCK_NUMBER_KEY]: quarry.openingNumber }),
      ...(quarry.openingYear === null
        ? {}
        : { [QUARRY_OPENING_BLOCK_YEAR_KEY]: String(quarry.openingYear) }),
    },
  };
}

/**
 * The small `MasterData` one draft needs, read on demand: the rows it already picked (a name and
 * an administrator-only rate), the delivery pair a receipt names, and the codes of every quarry a
 * block code may be computed for. The shared helpers (`stockRate`, `sawingRates`, `dressingRate`,
 * `currentTransportRate`, the summaries and the production costs) run unchanged over it.
 */
export function useDraftMasters(
  section: FactorySectionId,
  draft: FactoryDraft | undefined,
  quarries?: FactoryFormQuarry[]
): MasterData {
  const userId = useSessionUserId();
  const ids = draftRateIds(section, draft);
  const rates = useMasterRates(userId, ids);
  const carrierId = section === "receiving" ? (draft?.values.carrier ?? null) : null;
  const quarryId = draft?.values.quarry ?? null;
  const delivery = useDeliveryCharge(
    userId,
    carrierId,
    section === "receiving" ? quarryId : null
  );
  const colours = useQuarryColours(userId, section === "blocks" ? quarryId : null);

  return useMemo(() => {
    const base = createEmptyMasterData();
    for (const rate of rates.data ?? []) {
      const record = rateRecord(rate);
      switch (rate.kind) {
        case "dressing":
          base.dressing.push(record);
          break;
        case "sawing":
          base.sawing.push(record);
          break;
        case "processing":
          base.processing.push(record);
          break;
        default:
          base.stock.push(record);
      }
    }

    for (const quarry of quarries ?? []) {
      base.quarries.push(quarryRecord(quarry));
    }
    if (quarryId && !base.quarries.some((record) => record.id === quarryId)) {
      base.quarries.push({ id: quarryId, values: { name: draft?.labels?.quarry ?? "" } });
    }
    if (section === "blocks" && quarryId) {
      const quarry = base.quarries.find((record) => record.id === quarryId);
      if (quarry && colours.data) {
        quarry.colours = colours.data.map((colour) => colour.name);
        quarry.colourIds = colours.data.map((colour) => colour.id);
      }
    }

    if (carrierId && !base.carriers.some((record) => record.id === carrierId)) {
      base.carriers.push({
        id: carrierId,
        values: { name: draft?.labels?.carrier ?? "" },
      });
    }
    if (delivery.data?.exists && carrierId && quarryId) {
      base.transport.push({
        id: `transport-${carrierId}-${quarryId}`,
        values: {
          carrierId,
          quarryId,
          rate: delivery.data.rate ?? "",
        },
      });
    }

    return base;
  }, [
    carrierId,
    colours.data,
    delivery.data,
    draft?.labels,
    quarryId,
    quarries,
    rates.data,
    section,
  ]);
}
