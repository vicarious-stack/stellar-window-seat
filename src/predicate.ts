// Stellar claim predicates (CAP-23), evaluated against a ledger close time in whole seconds.
import { complement, intersect, union } from './intervals.ts';
import type { Interval } from './intervals.ts';

export type Predicate =
  | { readonly kind: 'unconditional' }
  | { readonly kind: 'and' | 'or'; readonly left: Predicate; readonly right: Predicate }
  | { readonly kind: 'not'; readonly inner: Predicate }
  | { readonly kind: 'beforeAbsolute'; readonly time: bigint }
  | { readonly kind: 'beforeRelative'; readonly seconds: bigint };

export const MAX_INT64 = 9223372036854775807n;
/** The network rejects predicates nested more than this many levels, counting the leaf. */
export const MAX_DEPTH = 4;

export class PredicateError extends Error {}

/** Accepts whole seconds as a number, bigint or digit string, within the non-negative int64 range. */
export function parseSeconds(value: unknown, field: string): bigint {
  const valid = typeof value === 'bigint'
    || (typeof value === 'number' && Number.isSafeInteger(value))
    || (typeof value === 'string' && /^\d{1,19}$/.test(value));
  const seconds = valid ? BigInt(value as bigint | number | string) : -1n;
  if (seconds < 0n || seconds > MAX_INT64) {
    throw new PredicateError(`${field} must be a whole number of seconds from 0 to ${MAX_INT64}.`);
  }
  return seconds;
}

const INSTANT = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(Z|([+-])(\d{2}):(\d{2}))$/;

/** Parses a timestamp with an explicit zone. Ledger close times have no fractions of a second. */
export function parseInstant(text: string, field = 'Time'): bigint {
  const parts = INSTANT.exec(text);
  const invalid = new PredicateError(`${field} must look like 2027-01-31T09:00:00Z.`);
  if (!parts) throw invalid;
  const [year, month, day, hour, minute, second] = parts.slice(1, 7).map(Number);
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  date.setUTCHours(hour, minute, second, 0);
  // A rolled-over field (30 February, hour 24) means the input named a time that does not exist.
  const rolled = date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day
    || date.getUTCHours() !== hour || minute > 59 || second > 59;
  if (rolled) throw invalid;
  const offset = parts[7] === 'Z' ? 0
    : (parts[8] === '+' ? 1 : -1) * (Number(parts[9]) * 3600 + Number(parts[10]) * 60);
  return BigInt(date.getTime() / 1000 - offset);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function absoluteTime(value: Record<string, unknown>): bigint {
  const { abs_before: text, abs_before_epoch: epoch } = value;
  if (epoch === undefined) {
    if (typeof text !== 'string') throw new PredicateError('abs_before must be a timestamp string.');
    return parseInstant(text, 'abs_before');
  }
  const time = parseSeconds(epoch, 'abs_before_epoch');
  // Horizon sends both. Its text form of very large years is not a standard timestamp, so only
  // a text form that parses is compared.
  if (typeof text === 'string' && INSTANT.test(text) && parseInstant(text, 'abs_before') !== time) {
    throw new PredicateError('abs_before and abs_before_epoch name different times.');
  }
  return time;
}

/** Parses the JSON shape Horizon uses for claimant predicates. */
export function parsePredicate(value: unknown, depth = 1): Predicate {
  if (depth > MAX_DEPTH) {
    throw new PredicateError(`Predicates can be nested at most ${MAX_DEPTH} levels deep.`);
  }
  if (!isRecord(value)) throw new PredicateError('Each predicate must be a JSON object.');
  const keys = Object.keys(value).sort().join('+');
  switch (keys) {
    case 'unconditional':
      if (value.unconditional !== true) throw new PredicateError('unconditional must be true.');
      return { kind: 'unconditional' };
    case 'and':
    case 'or': {
      const items = value[keys];
      if (!Array.isArray(items) || items.length !== 2) {
        throw new PredicateError(`"${keys}" needs exactly two predicates.`);
      }
      return { kind: keys, left: parsePredicate(items[0], depth + 1), right: parsePredicate(items[1], depth + 1) };
    }
    case 'not':
      return { kind: 'not', inner: parsePredicate(value.not, depth + 1) };
    case 'abs_before':
    case 'abs_before_epoch':
    case 'abs_before+abs_before_epoch':
      return { kind: 'beforeAbsolute', time: absoluteTime(value) };
    case 'rel_before':
      return { kind: 'beforeRelative', seconds: parseSeconds(value.rel_before, 'rel_before') };
    default:
      throw new PredicateError(
        'Each predicate needs exactly one of unconditional, and, or, not, abs_before or rel_before.');
  }
}

/** The deadline the network stores for a relative rule: creation close time plus the duration. */
export function relativeDeadline(created: bigint, seconds: bigint): bigint {
  const deadline = created + seconds;
  return deadline > MAX_INT64 ? MAX_INT64 : deadline;
}

/** Whether a claim included in a ledger that closes at `closeTime` passes the predicate. */
export function isSatisfied(predicate: Predicate, created: bigint, closeTime: bigint): boolean {
  switch (predicate.kind) {
    case 'unconditional':
      return true;
    case 'and':
      return isSatisfied(predicate.left, created, closeTime) && isSatisfied(predicate.right, created, closeTime);
    case 'or':
      return isSatisfied(predicate.left, created, closeTime) || isSatisfied(predicate.right, created, closeTime);
    case 'not':
      return !isSatisfied(predicate.inner, created, closeTime);
    case 'beforeAbsolute':
      return closeTime < predicate.time;
    case 'beforeRelative':
      return closeTime < relativeDeadline(created, predicate.seconds);
  }
}

/** All close times from creation onwards at which the predicate passes. */
export function windows(predicate: Predicate, created: bigint): Interval[] {
  const until = (time: bigint): Interval[] => (time > created ? [{ from: created, to: time }] : []);
  switch (predicate.kind) {
    case 'unconditional':
      return [{ from: created, to: null }];
    case 'and':
      return intersect(windows(predicate.left, created), windows(predicate.right, created));
    case 'or':
      return union(windows(predicate.left, created), windows(predicate.right, created));
    case 'not':
      return complement(windows(predicate.inner, created), created);
    case 'beforeAbsolute':
      return until(predicate.time);
    case 'beforeRelative':
      return until(relativeDeadline(created, predicate.seconds));
  }
}
