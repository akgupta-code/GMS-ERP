import { CONSUMABLE_TYPES } from "@/constants/consumables";
import { MASTER_LOCK_REASONS } from "@/constants/master-lock-reasons";
import type { RatedCategory, RatedMasterSpec } from "@/types/rated-master";

/**
 * Each rated master's form contract. The consumable sheet is the pattern; the other three follow it
 * with their own identity fields and rate key. Labels come from `masterConfig`.
 */
export const RATED_MASTER_SPECS: Record<RatedCategory, RatedMasterSpec> = {
  dressing: {
    category: "dressing",
    identity: [{ key: "name", kind: "text" }],
    kind: "dressing",
    lockReasons: { name: MASTER_LOCK_REASONS.dressing.name },
    rateKey: "rate",
  },
  sawing: {
    category: "sawing",
    identity: [{ key: "name", kind: "text" }],
    kind: "sawing",
    lockReasons: { name: MASTER_LOCK_REASONS.sawing.name },
    rateKey: "area",
  },
  stock: {
    category: "stock",
    choices: CONSUMABLE_TYPES,
    identity: [
      { key: "type", kind: "choice" },
      { key: "name", kind: "text" },
    ],
    kind: "consumable",
    lockReasons: { name: MASTER_LOCK_REASONS.stock.name, type: MASTER_LOCK_REASONS.stock.type },
    rateKey: "rate",
  },
  transport: {
    category: "transport",
    identity: [
      { key: "carrierId", kind: "dependency" },
      { key: "quarryId", kind: "dependency" },
    ],
    kind: "transport",
    lockReasons: {
      carrierId: MASTER_LOCK_REASONS.transport.carrierId,
      quarryId: MASTER_LOCK_REASONS.transport.quarryId,
    },
    rateKey: "rate",
  },
};
