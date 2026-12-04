/** One run of a word diff: text both versions share, or text only the earlier or only the current has. */
export interface WordDiffRun {
  kind: "added" | "removed" | "same";
  text: string;
}

/**
 * The units a diff compares: a run of spaces, a run of letters or digits, or one other character. The
 * ranges stand in for Unicode letters, so the pattern needs no `u` flag and compiles for ES2017.
 */
const TOKEN = /\s+|[A-Za-z0-9_À-￿]+|[^\sA-Za-z0-9_À-￿]/g;
const WHITESPACE_ONLY = /^\s+$/;
const HAS_WORD = /\S/;
/** Past this share of changed words the two texts are a rewrite, and a word diff would only be noise. */
const REWRITE_SHARE = 0.6;
/** The largest table the comparison builds, in cells. Longer texts count as a rewrite. */
const MAX_TABLE_CELLS = 1_000_000;

function tokenize(text: string): string[] {
  return text.match(TOKEN) ?? [];
}

function joined(runs: WordDiffRun[]): string {
  return runs.map((run) => run.text).join("");
}

/** The edit script for the middle of two token lists, or `null` when the tables would be too large. */
function lcsScript(earlier: string[], current: string[]): WordDiffRun[] | null {
  const width = current.length + 1;
  if ((earlier.length + 1) * width > MAX_TABLE_CELLS) return null;
  // table[i][j] is the longest common run of earlier[i..] and current[j..].
  const table = new Uint16Array((earlier.length + 1) * width);
  for (let i = earlier.length - 1; i >= 0; i -= 1) {
    for (let j = current.length - 1; j >= 0; j -= 1) {
      table[i * width + j] =
        earlier[i] === current[j]
          ? table[(i + 1) * width + j + 1] + 1
          : Math.max(table[(i + 1) * width + j], table[i * width + j + 1]);
    }
  }
  const script: WordDiffRun[] = [];
  let i = 0;
  let j = 0;
  while (i < earlier.length && j < current.length) {
    if (earlier[i] === current[j]) {
      script.push({ kind: "same", text: earlier[i] });
      i += 1;
      j += 1;
    } else if (table[(i + 1) * width + j] >= table[i * width + j + 1]) {
      script.push({ kind: "removed", text: earlier[i] });
      i += 1;
    } else {
      script.push({ kind: "added", text: current[j] });
      j += 1;
    }
  }
  script.push(...earlier.slice(i).map((text) => ({ kind: "removed" as const, text })));
  script.push(...current.slice(j).map((text) => ({ kind: "added" as const, text })));
  return script;
}

/** The edit script of two token lists. A shared head and tail are kept as they are, so the table covers only the change. */
function editScript(earlier: string[], current: string[]): WordDiffRun[] | null {
  let head = 0;
  while (head < earlier.length && head < current.length && earlier[head] === current[head]) {
    head += 1;
  }
  let tailEarlier = earlier.length;
  let tailCurrent = current.length;
  while (
    tailEarlier > head &&
    tailCurrent > head &&
    earlier[tailEarlier - 1] === current[tailCurrent - 1]
  ) {
    tailEarlier -= 1;
    tailCurrent -= 1;
  }
  const middle = lcsScript(earlier.slice(head, tailEarlier), current.slice(head, tailCurrent));
  if (middle === null) return null;
  const same = (text: string): WordDiffRun => ({ kind: "same", text });
  return [...earlier.slice(0, head).map(same), ...middle, ...earlier.slice(tailEarlier).map(same)];
}

function pushSame(runs: WordDiffRun[], script: WordDiffRun[]): void {
  for (const op of script) runs.push({ kind: "same", text: op.text });
}

/**
 * A stretch between two shared words. Its spaces run through the change, so `X Z` against `Y W` is
 * one removed run and one added run, not two phrases with a gap. Spaces at either end stay plain.
 */
function pushChangeRun(runs: WordDiffRun[], segment: WordDiffRun[]): void {
  let first = 0;
  while (first < segment.length && segment[first].kind === "same") first += 1;
  let last = segment.length;
  while (last > first && segment[last - 1].kind === "same") last -= 1;
  pushSame(runs, segment.slice(0, first));
  const core = segment.slice(first, last);
  if (core.some((op) => op.kind === "removed")) {
    runs.push({ kind: "removed", text: joined(core.filter((op) => op.kind !== "added")) });
  }
  if (core.some((op) => op.kind === "added")) {
    runs.push({ kind: "added", text: joined(core.filter((op) => op.kind !== "removed")) });
  }
  pushSame(runs, segment.slice(last));
}

/** Joins neighbouring runs of one kind, so each highlight is one phrase. */
function mergeRuns(runs: WordDiffRun[]): WordDiffRun[] {
  const merged: WordDiffRun[] = [];
  for (const run of runs) {
    const previous = merged.at(-1);
    if (previous && previous.kind === run.kind) previous.text += run.text;
    else merged.push({ ...run });
  }
  return merged;
}

/** Runs in reading order. Changed words group into phrases; shared words stay as they are. */
function toRuns(script: WordDiffRun[]): WordDiffRun[] {
  const runs: WordDiffRun[] = [];
  let start = 0;
  for (let index = 0; index < script.length; index += 1) {
    const op = script[index];
    if (op.kind !== "same" || WHITESPACE_ONLY.test(op.text)) continue;
    pushChangeRun(runs, script.slice(start, index));
    runs.push({ kind: "same", text: op.text });
    start = index + 1;
  }
  pushChangeRun(runs, script.slice(start));
  return mergeRuns(runs);
}

/**
 * The word-level difference between an earlier and a current text, as runs in reading order. Concatenating
 * the `same` and `removed` runs gives the earlier text; the `same` and `added` runs give the current one.
 *
 * Returns `null` when more than about 60% of the words changed, or the texts are too long to compare:
 * a word diff of a rewrite is noise, so the caller shows the two texts whole. An empty side is a plain
 * addition or removal, never a rewrite.
 */
export function wordDiff(earlier: string, current: string): WordDiffRun[] | null {
  if (earlier === current) return earlier === "" ? [] : [{ kind: "same", text: earlier }];
  if (earlier === "") return [{ kind: "added", text: current }];
  if (current === "") return [{ kind: "removed", text: earlier }];
  const earlierTokens = tokenize(earlier);
  const currentTokens = tokenize(current);
  const script = editScript(earlierTokens, currentTokens);
  if (script === null) return null;
  const words =
    earlierTokens.filter((token) => HAS_WORD.test(token)).length +
    currentTokens.filter((token) => HAS_WORD.test(token)).length;
  const changed = script.filter((op) => op.kind !== "same" && HAS_WORD.test(op.text)).length;
  if (changed > REWRITE_SHARE * words) return null;
  return toRuns(script);
}
