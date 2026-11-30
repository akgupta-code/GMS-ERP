import {
  type FactoryDraft,
  type FactoryLine,
  type FactoryRecords,
  getPurchaseCost,
  getReceivedBlockLine,
  getTransportShare,
  volume,
} from "@/lib/factory/factory-operations";
import { appliedValue, dressingRate } from "@/lib/masters/master-costs";
import type { MasterData } from "@/lib/masters/master-data";

const pieceSequencePattern = /^\d+$/;

export function getDressingCuts(draft: FactoryDraft): FactoryLine[] {
  if (draft.cuts) {
    return draft.cuts;
  }
  const count = Number(draft.values.cuts);
  if (!Number.isSafeInteger(count) || count < 1) {
    return [];
  }
  const rate = appliedValue(draft.values, "appliedCutRate");
  const machine = draft.values.machine || "";
  return Array.from({ length: count }, (_, index) => ({
    id: `cut-${index + 1}`,
    labels: { machine: draft.labels?.machine ?? "" },
    values: {
      machine,
      ...(rate === undefined ? {} : { appliedCutRate: rate }),
    },
  }));
}

/**
 * Dressing cost in ₹ = Σ cut rate over the entry's cuts, where each cut uses its saved rate
 * (or the machine's live rate for a new cut). Unrounded.
 */
export function getDressingCost(draft: FactoryDraft, data: MasterData): number {
  return getDressingCuts(draft).reduce((sum, cut) => sum + dressingRate(cut.values, data), 0);
}

export function getDressingMachines(draft: FactoryDraft): string {
  return [...new Set(getDressingCuts(draft).map((cut) => cut.labels?.machine ?? ""))].join(", ");
}

export function getRootBlockCode(code: string): string {
  return code.split("/")[0];
}

export function getDressingPieceSequence(draft: FactoryDraft): number {
  const prefix = `${getRootBlockCode(draft.values.block)}/`;
  return draft.lines.reduce((highest, line) => {
    const suffix = line.id.startsWith(prefix) ? line.id.slice(prefix.length) : "";
    const sequence = pieceSequencePattern.test(suffix) ? Number(suffix) : 0;
    return Number.isSafeInteger(sequence) ? Math.max(highest, sequence) : highest;
  }, draft.pieceSequence ?? 0);
}

function getPieceRevision(records: FactoryRecords, dressingId: string, code: string) {
  const record = records.pieces.find((item) => item.id === dressingId);
  const line = record?.operation?.lines.find((item) => item.id === code);
  return record && line
    ? {
        ...line,
        block: getRootBlockCode(record.operation?.values.block ?? ""),
        dressingId,
        material: record.material,
      }
    : undefined;
}

// A physical piece keeps its code. Each dressing entry retains its measured revision.
export function getCurrentDressedPieces(records: FactoryRecords) {
  return records.pieces.flatMap((record) =>
    (record.operation?.lines ?? [])
      .filter(
        (line) =>
          !records.pieces.some(
            (consumer) =>
              consumer.operation?.inputDressingId === record.id &&
              consumer.operation.values.block === line.id
          )
      )
      .map((line) => ({
        ...line,
        block: getRootBlockCode(record.operation?.values.block ?? ""),
        dressingId: record.id,
        material: record.material,
      }))
  );
}

export function getDressingInput(
  draft: FactoryDraft,
  records: FactoryRecords
): FactoryLine | undefined {
  return draft.inputDressingId
    ? getPieceRevision(records, draft.inputDressingId, draft.values.block)
    : getReceivedBlockLine(draft.values.block, records);
}

export function getSawingInput(draft: FactoryDraft, records: FactoryRecords) {
  return draft.inputDressingId
    ? getPieceRevision(records, draft.inputDressingId, draft.values.piece)
    : getCurrentDressedPieces(records).find((piece) => piece.id === draft.values.piece);
}

export function withDressingSource(
  draft: FactoryDraft,
  code: string,
  records: FactoryRecords
): FactoryDraft {
  const piece = getCurrentDressedPieces(records).find((item) => item.id === code);
  return {
    ...draft,
    inputDressingId: piece?.dressingId,
    lines: piece
      ? [{ id: piece.id, values: { ...piece.values } }]
      : [{ id: "piece-1", values: { height: "", length: "", width: "" } }],
    values: { ...draft.values, block: code },
  };
}

/**
 * Costs, in ₹, of one dressed piece: the block purchase, its transport share and every dressing
 * cut on the way, each split by volume — a revision's cost is divided over its output pieces in
 * proportion to piece volume ÷ total output volume (re-dressing inherits its source's costs and
 * adds its own cuts). Unrounded, so the pieces' shares add back to the source costs.
 */
export function getDressedPieceCosts(
  records: FactoryRecords,
  dressingId: string,
  code: string,
  data: MasterData,
  visited = new Set<string>()
): { dressing: number; purchase: number; transport: number } {
  if (visited.has(dressingId)) {
    throw new Error("Dressing history contains a cycle.");
  }
  visited.add(dressingId);
  const draft = records.pieces.find((record) => record.id === dressingId)?.operation;
  const piece = draft?.lines.find((line) => line.id === code);
  if (!(draft && piece)) {
    throw new Error("The source dressing revision is missing.");
  }
  const outputVolume = draft.lines.reduce((sum, line) => sum + volume(line.values), 0);
  const volumeShare = outputVolume > 0 ? volume(piece.values) / outputVolume : 0;
  if (draft.inputDressingId) {
    const inherited = getDressedPieceCosts(
      records,
      draft.inputDressingId,
      draft.values.block,
      data,
      visited
    );
    const ownDressing = inherited.dressing + getDressingCost(draft, data);
    return {
      dressing: ownDressing * volumeShare,
      purchase: inherited.purchase * volumeShare,
      transport: inherited.transport * volumeShare,
    };
  }
  const source = records.blocks.find((block) => block.id === draft.values.block);
  const receipt = records.receiving.find((item) =>
    item.operation?.selectedIds.includes(draft.values.block)
  )?.operation;
  const transportShare = receipt ? getTransportShare(receipt, records, data) : 0;
  return {
    dressing: getDressingCost(draft, data) * volumeShare,
    purchase: getPurchaseCost(source) * volumeShare,
    transport: transportShare * volumeShare,
  };
}
