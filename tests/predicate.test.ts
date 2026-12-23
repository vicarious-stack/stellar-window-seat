import assert from 'node:assert/strict';
import test from 'node:test';
import { complement, contains, intersect, normalize } from '../src/intervals.ts';
import {
  isSatisfied, MAX_INT64, parseInstant, parsePredicate, PredicateError, windows,
} from '../src/predicate.ts';
import type { Predicate } from '../src/predicate.ts';

const created = 1000n;
const before = (time: bigint): Predicate => ({ kind: 'beforeAbsolute', time });
const not = (inner: Predicate): Predicate => ({ kind: 'not', inner });

test('a deadline excludes its own second and its opposite includes it', () => {
  assert.equal(isSatisfied(before(2000n), created, 1999n), true);
  assert.equal(isSatisfied(before(2000n), created, 2000n), false);
  assert.equal(isSatisfied(not(before(2000n)), created, 2000n), true);
  assert.deepEqual(windows(before(2000n), created), [{ from: 1000n, to: 2000n }]);
  assert.deepEqual(windows(not(before(2000n)), created), [{ from: 2000n, to: null }]);
});

test('windows are clipped at creation', () => {
  assert.deepEqual(windows(before(500n), created), []);
  assert.deepEqual(windows(before(created), created), []);
  assert.deepEqual(windows(not(before(500n)), created), [{ from: 1000n, to: null }]);
});

test('relative durations count from creation and stop at the int64 limit', () => {
  const rule = parsePredicate({ rel_before: '60' });
  assert.deepEqual(windows(rule, created), [{ from: 1000n, to: 1060n }]);
  const forever = parsePredicate({ rel_before: String(MAX_INT64) });
  assert.deepEqual(windows(forever, created), [{ from: 1000n, to: MAX_INT64 }]);
});

test('OR leaves a gap, and touching windows join', () => {
  const gap: Predicate = { kind: 'or', left: before(2000n), right: not(before(3000n)) };
  assert.deepEqual(windows(gap, created), [{ from: 1000n, to: 2000n }, { from: 3000n, to: null }]);
  const joined: Predicate = { kind: 'or', left: before(2000n), right: not(before(2000n)) };
  assert.deepEqual(windows(joined, created), [{ from: 1000n, to: null }]);
});

test('interval sets', () => {
  assert.deepEqual(normalize([{ from: 5n, to: 5n }, { from: 3n, to: 4n }, { from: 4n, to: 6n }]),
    [{ from: 3n, to: 6n }]);
  assert.deepEqual(intersect([{ from: 1n, to: 5n }], [{ from: 5n, to: 9n }]), []);
  assert.deepEqual(complement([{ from: 3n, to: 5n }], 1n), [{ from: 1n, to: 3n }, { from: 5n, to: null }]);
});

test('parses the shapes Horizon returns', () => {
  assert.deepEqual(
    parsePredicate({ abs_before: '2027-01-01T00:00:00Z', abs_before_epoch: '1798761600' }),
    before(1798761600n));
  assert.deepEqual(
    parsePredicate({ abs_before: '+292277026596-12-04T15:30:07Z', abs_before_epoch: String(MAX_INT64) }),
    before(MAX_INT64));
  assert.deepEqual(parsePredicate({ not: { unconditional: true } }), not({ kind: 'unconditional' }));
});

test('rejects what the network would reject', () => {
  const deep = { not: { not: { not: { not: { unconditional: true } } } } };
  for (const bad of [
    null, [], {}, { unconditional: false }, { and: [{ unconditional: true }] },
    { or: [{ unconditional: true }, { unconditional: true }, { unconditional: true }] },
    { rel_before: '-1' }, { rel_before: 1.5 }, { rel_before: '9223372036854775808' },
    { abs_before: '2027-02-30T00:00:00Z' }, { abs_before: '2027-01-01T00:00:00' },
    { abs_before: '2027-01-01T00:00:00Z', abs_before_epoch: '5' },
    { rel_before: '1', unconditional: true }, deep,
  ]) {
    assert.throws(() => parsePredicate(bad), PredicateError, JSON.stringify(bad));
  }
  assert.doesNotThrow(() => parsePredicate(deep.not));
});

test('timestamps respect their zone', () => {
  assert.equal(parseInstant('2027-01-01T05:30:00+05:30'), parseInstant('2027-01-01T00:00:00Z'));
  assert.throws(() => parseInstant('2027-01-01T24:00:00Z'), PredicateError);
});

test('interval windows agree with direct evaluation for random rules', () => {
  let seed = 20261223;
  const random = (limit: number) => {
    seed = (seed * 48271) % 2147483647;
    return seed % limit;
  };
  const build = (levels: number): Predicate => {
    const choice = random(levels > 1 ? 6 : 3);
    if (choice === 0) return { kind: 'unconditional' };
    if (choice === 1) return before(BigInt(990 + random(40)));
    if (choice === 2) return { kind: 'beforeRelative', seconds: BigInt(random(30)) };
    if (choice === 3) return not(build(levels - 1));
    return { kind: choice === 4 ? 'and' : 'or', left: build(levels - 1), right: build(levels - 1) };
  };
  for (let round = 0; round < 2000; round += 1) {
    const rule = build(4);
    const inside = windows(rule, created);
    for (let time = created; time < 1045n; time += 1n) {
      assert.equal(contains(inside, time), isSatisfied(rule, created, time), `round ${round}, time ${time}`);
    }
  }
});
