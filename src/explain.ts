// Turns a predicate into the answer a support desk needs: windows, gaps, the state at one
// close time and the same three things for every nested rule.
import { boundaries, complement, contains } from './intervals.ts';
import type { Interval } from './intervals.ts';
import { formatDuration, formatTime } from './format.ts';
import { relativeDeadline, windows } from './predicate.ts';
import type { Predicate } from './predicate.ts';

/** Ledgers close a few seconds apart, so a window this short may contain none. */
export const SHORT_WINDOW_SECONDS = 10n;

export interface Rule {
  readonly title: string;
  readonly windows: readonly Interval[];
  readonly trueNow: boolean;
  readonly children: readonly Rule[];
}

export interface Explanation {
  readonly created: bigint;
  readonly at: bigint;
  readonly beforeCreation: boolean;
  readonly open: boolean;
  /** Next second after `at` at which the answer flips; null when it never changes again. */
  readonly nextChange: bigint | null;
  readonly windows: readonly Interval[];
  readonly gaps: readonly Interval[];
  readonly boundaries: readonly bigint[];
  readonly warnings: readonly string[];
  readonly rule: Rule;
}

function title(predicate: Predicate, created: bigint): string {
  switch (predicate.kind) {
    case 'unconditional':
      return 'Always true';
    case 'and':
      return 'AND: both rules below must be true';
    case 'or':
      return 'OR: at least one rule below must be true';
    case 'not':
      return 'NOT: true exactly when the rule below is false';
    case 'beforeAbsolute':
      return `Ledger closes before ${formatTime(predicate.time)}`;
    case 'beforeRelative':
      return `Ledger closes less than ${formatDuration(predicate.seconds)} after creation `
        + `(before ${formatTime(relativeDeadline(created, predicate.seconds))})`;
  }
}

function rule(predicate: Predicate, created: bigint, at: bigint): Rule {
  const inside = windows(predicate, created);
  const children = predicate.kind === 'and' || predicate.kind === 'or'
    ? [predicate.left, predicate.right]
    : predicate.kind === 'not' ? [predicate.inner] : [];
  return {
    title: title(predicate, created),
    windows: inside,
    trueNow: contains(inside, at),
    children: children.map((child) => rule(child, created, at)),
  };
}

export function explain(predicate: Predicate, created: bigint, at: bigint): Explanation {
  const tree = rule(predicate, created, at);
  const inside = tree.windows;
  const beforeCreation = at < created;
  const changes = boundaries(inside, created);
  const warnings: string[] = [];
  if (inside.length === 0) {
    warnings.push('This window never opens after creation, so the claimant can never claim.');
  }
  if (inside.some(({ from, to }) => to !== null && to - from < SHORT_WINDOW_SECONDS)) {
    warnings.push(`A window shorter than ${SHORT_WINDOW_SECONDS} seconds may fall between two ledger closes.`);
  }
  return {
    created,
    at,
    beforeCreation,
    open: !beforeCreation && tree.trueNow,
    nextChange: changes.find((time) => time > at) ?? null,
    windows: inside,
    gaps: complement(inside, created),
    boundaries: changes,
    warnings,
    rule: tree,
  };
}
