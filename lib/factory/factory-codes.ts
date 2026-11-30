const factoryCodePattern = /^#?([A-Z][A-Z0-9]*)-(\d+)(?:-(\d{2}))?(?:\/(\d+))?(?:-S(\d+))?$/;
const leadingZerosPattern = /^0+(?=\d)/;
const codeListSeparator = /(,\s*)/;
const slabCodePattern = /^(.+)-S(\d+)$/;

interface SlabCodeGroup {
  piece: string;
  serials: number[];
}

// Keep stored legacy references intact; only their human-readable labels change.
export function formatFactoryCode(code: string): string {
  const match = code.match(factoryCodePattern);
  if (!match) {
    return code;
  }
  const [, prefix, serial, year, piece, slab] = match;
  return `#${prefix}-${serial.replace(leadingZerosPattern, "")}${year ? `-${year}` : ""}${piece ? `/${piece.replace(leadingZerosPattern, "")}` : ""}${slab ? `-S${slab.replace(leadingZerosPattern, "")}` : ""}`;
}

function formatSlabCodeGroup({ piece, serials }: SlabCodeGroup): string {
  const ranges: { start: number; end: number }[] = [];
  for (const serial of [...new Set(serials)].toSorted((a, b) => a - b)) {
    const previous = ranges.at(-1);
    if (previous && serial === previous.end + 1) {
      previous.end = serial;
    } else {
      ranges.push({ end: serial, start: serial });
    }
  }
  return `${piece}-${ranges
    .map(({ start, end }) => (start === end ? `S${start}` : `S${start} – S${end}`))
    .join(", ")}`;
}

// Collapse only consecutive slabs from the same piece, never across gaps or pieces.
export function formatSlabUinList(ids: readonly string[]): string {
  const groups = new Map<string, SlabCodeGroup>();
  const labels: (string | SlabCodeGroup)[] = [];
  for (const id of ids) {
    const code = formatFactoryCode(id.trim());
    const match = code.match(slabCodePattern);
    const serial = Number(match?.[2]);
    if (!(match && Number.isSafeInteger(serial) && serial > 0)) {
      labels.push(code);
      continue;
    }
    const [, piece] = match;
    let group = groups.get(piece);
    if (!group) {
      group = { piece, serials: [] };
      groups.set(piece, group);
      labels.push(group);
    }
    group.serials.push(serial);
  }
  return labels
    .map((label) => (typeof label === "string" ? label : formatSlabCodeGroup(label)))
    .join(", ");
}

export function formatFactoryCodeList(
  value: string,
  options: { compactSlabs?: boolean } = {}
): string {
  const normalized = value.split(codeListSeparator).map(formatFactoryCode).join("");
  if (options.compactSlabs === false) {
    return normalized;
  }
  const codes = normalized.split(",");
  return codes.some((code) => slabCodePattern.test(code.trim()))
    ? formatSlabUinList(codes)
    : normalized;
}
