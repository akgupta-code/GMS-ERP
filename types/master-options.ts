/** A named master option the shared factory forms need, without its admin-only details. */
interface MasterOptionEntity {
  /** Quarry colour names, so a member's edit replay can validate a block's colour. */
  colours?: string[];
  id: string;
  name: string;
}

/** A carrier and quarry pair that has a delivery charge. The amount is admin-only. */
interface TransportPairOption {
  carrierId: string;
  quarryId: string;
}

export interface MemberMasterOptions {
  carriers: MasterOptionEntity[];
  /** Dressing machines an employee can select; the cost per cut stays admin-only. */
  dressingMachines: MasterOptionEntity[];
  quarries: MasterOptionEntity[];
  /** Sawing machines an employee can select; the cost per sq. ft. stays admin-only. */
  sawingMachines: MasterOptionEntity[];
  transportPairs: TransportPairOption[];
}
