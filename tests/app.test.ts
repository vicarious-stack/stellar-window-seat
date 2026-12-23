import assert from 'node:assert/strict';
import test from 'node:test';
import { examples } from '../src/examples.ts';
import { explain } from '../src/explain.ts';
import { formatDuration, formatTime } from '../src/format.ts';
import { HorizonError, loadBalance } from '../src/horizon.ts';
import { MAX_INT64, parseInstant, parsePredicate } from '../src/predicate.ts';
import record from '../testnet/record.json' with { type: 'json' };

function answer(name: string) {
  const example = examples.find((item) => item.name === name);
  assert(example, name);
  return explain(parsePredicate(example.predicate), parseInstant(example.created), parseInstant(example.at));
}

test('worked examples answer the question their story asks', () => {
  const cooling = answer('Cooling-off period');
  assert.equal(cooling.open, false);
  assert.equal(cooling.nextChange, parseInstant('2027-01-08T00:00:00Z'));
  assert.equal(answer('Claim deadline').open, false, 'the deadline second itself is closed');
  const gap = answer('Two windows and a gap');
  assert.equal(gap.open, false);
  assert.equal(gap.windows.length, 2);
  assert.equal(answer('Nested: a week in January, or February onwards').open, true);
  assert.match(answer('Rules that never overlap').warnings[0], /never opens/);
  assert.match(answer('Deadline before creation').warnings[0], /never opens/);
});

test('explains every nested rule and warns about very short windows', () => {
  const created = 1000n;
  const result = explain(parsePredicate({ and: [{ rel_before: '5' }, { not: { rel_before: '2' } }] }), created, 1002n);
  assert.equal(result.open, true);
  assert.equal(result.rule.children.length, 2);
  assert.equal(result.rule.children[1].children.length, 1);
  assert.match(result.warnings[0], /shorter than 10 seconds/);
  assert.equal(explain(parsePredicate({ unconditional: true }), created, 999n).beforeCreation, true);
});

test('formats times beyond the calendar as raw seconds', () => {
  assert.equal(formatTime(0n), '1970-01-01T00:00:00Z');
  assert.equal(formatTime(MAX_INT64), `epoch ${MAX_INT64}`);
  assert.equal(formatDuration(90061n), '1 day 1 hour 1 minute 1 second');
});

test('the recorded Testnet plan covers both outcomes', () => {
  assert.equal(record.balances.length, 6);
  assert.deepEqual([...new Set(record.checks.map((check) => check.outcome))].sort(), ['claimed', 'refused']);
  for (const item of [...record.balances, ...record.checks]) parsePredicate(item.predicate);
});

const id = `00000000${'ab'.repeat(32)}`;
const claimants = [{ destination: 'GEXAMPLE', predicate: { unconditional: true } }];
const creation = {
  type: 'create_claimable_balance', asset: 'native', amount: '1.0000000', claimants,
  created_at: '2026-12-23T00:00:00Z', source_account: 'GSOURCE', transaction_hash: 'ff',
};

function horizon(entryStatus: number, records: unknown[] = [creation]): typeof fetch {
  return async (input) => String(input).includes('/operations')
    ? Response.json({ _embedded: { records } })
    : new Response(JSON.stringify({ asset: 'native', amount: '1.0000000', claimants }), { status: entryStatus });
}

test('reads a live balance and a removed one', async () => {
  const live = await loadBalance(id, horizon(200));
  assert.equal(live.exists, true);
  assert.equal(live.created, parseInstant('2026-12-23T00:00:00Z'));
  assert.equal((await loadBalance(id, horizon(404))).exists, false);
});

test('reports bad IDs, unknown balances and server failures', async () => {
  await assert.rejects(loadBalance('abc', horizon(200)), HorizonError);
  await assert.rejects(loadBalance(id, horizon(404, [])), /no record/);
  await assert.rejects(loadBalance(id, horizon(503)), /status 503/);
});
