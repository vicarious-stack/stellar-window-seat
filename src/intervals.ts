// Sets of whole ledger-close seconds, written as sorted, disjoint half-open intervals [from, to).

export interface Interval {
  readonly from: bigint;
  /** First second that is no longer inside the interval; null when it never ends. */
  readonly to: bigint | null;
}

const before = (a: bigint | null, b: bigint | null): boolean => a !== null && (b === null || a < b);
const earlier = (a: bigint | null, b: bigint | null) => (before(a, b) ? a : b);
const later = (a: bigint | null, b: bigint | null) => (before(a, b) ? b : a);

/** Sorts, drops empty intervals and merges any that overlap or touch. */
export function normalize(list: readonly Interval[]): Interval[] {
  const sorted = list
    .filter((item) => item.to === null || item.from < item.to)
    .sort((a, b) => (a.from < b.from ? -1 : a.from > b.from ? 1 : 0));
  const merged: Interval[] = [];
  for (const item of sorted) {
    const last = merged.at(-1);
    if (last && (last.to === null || item.from <= last.to)) {
      merged[merged.length - 1] = { from: last.from, to: later(last.to, item.to) };
    } else {
      merged.push(item);
    }
  }
  return merged;
}

export function union(a: readonly Interval[], b: readonly Interval[]): Interval[] {
  return normalize([...a, ...b]);
}

export function intersect(a: readonly Interval[], b: readonly Interval[]): Interval[] {
  return normalize(a.flatMap((left) => b.map((right) => ({
    from: left.from > right.from ? left.from : right.from,
    to: earlier(left.to, right.to),
  }))));
}

/** Everything from `start` onwards that is not in `list`. */
export function complement(list: readonly Interval[], start: bigint): Interval[] {
  const gaps: Interval[] = [];
  let cursor = start;
  for (const item of normalize(list)) {
    if (item.from > cursor) gaps.push({ from: cursor, to: item.from });
    if (item.to === null) return gaps;
    if (item.to > cursor) cursor = item.to;
  }
  gaps.push({ from: cursor, to: null });
  return gaps;
}

export function contains(list: readonly Interval[], time: bigint): boolean {
  return list.some((item) => time >= item.from && (item.to === null || time < item.to));
}

/** Every second at which membership changes, in order, not counting `start` itself. */
export function boundaries(list: readonly Interval[], start: bigint): bigint[] {
  return normalize(list)
    .flatMap((item) => (item.to === null ? [item.from] : [item.from, item.to]))
    .filter((time) => time > start);
}
