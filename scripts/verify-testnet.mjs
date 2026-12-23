// Re-verify every Testnet claim in testnet/record.json from public Horizon data.
// Read-only: no wallet, no key. Usage: npm run verify:testnet
import assert from 'node:assert/strict';
import { Networks, TransactionBuilder, xdr } from '@stellar/stellar-sdk';
import record from '../testnet/record.json' with { type: 'json' };
import { formatWindows } from '../src/format.ts';
import { HORIZON, loadBalance } from '../src/horizon.ts';
import { contains } from '../src/intervals.ts';
import { isSatisfied, parseInstant, parsePredicate, windows } from '../src/predicate.ts';
import { fromXdr } from './xdr-predicate.mjs';

console.log(`Balances owned by ${record.account}`);
for (const item of record.balances) {
  const balance = await loadBalance(item.balanceId);
  assert.equal(balance.exists, true, `${item.name}: the balance is gone`);
  assert.equal(balance.createdBy, record.account);
  assert.equal(balance.createdIn, item.transactionHash);
  assert.equal(balance.claimants.length, 1);
  assert.equal(balance.claimants[0].destination, record.account);
  // The network stores relative durations as fixed deadlines. The windows of what it stores
  // must equal the windows of the rule that was asked for.
  const stored = windows(parsePredicate(balance.claimants[0].predicate), balance.created);
  assert.deepEqual(stored, windows(parsePredicate(item.predicate), balance.created), item.name);
  console.log(`  ok  ${item.name}: ${formatWindows(stored)}`);
}

async function transaction(hash) {
  const response = await fetch(`${HORIZON}/transactions/${hash}`, { signal: AbortSignal.timeout(10000) });
  assert.equal(response.status, 200, `Horizon has no transaction ${hash}`);
  return response.json();
}

console.log('Claims run in the same ledger that created their balance');
for (const check of record.checks) {
  const reply = await transaction(check.transactionHash);
  const envelope = TransactionBuilder.fromXDR(reply.envelope_xdr, Networks.TESTNET);
  // The envelope must hash to the recorded transaction, so its contents cannot be swapped.
  assert.equal(Buffer.from(envelope.hash()).toString('hex'), check.transactionHash);
  assert.equal(envelope.source, record.account);
  const [create, claim] = envelope.operations;
  assert.deepEqual(envelope.operations.map((op) => op.type), ['createClaimableBalance', 'claimClaimableBalance']);
  assert.equal(claim.balanceId, check.balanceId);
  assert.equal(envelope.getClaimableBalanceId(0), claim.balanceId, 'The claim is for another balance');

  const predicate = fromXdr(create.claimants[0].predicate);
  assert.deepEqual(predicate, parsePredicate(check.predicate), `${check.name}: different rule on chain`);
  // Both operations ran at this ledger's close time, which is also the balance's creation time.
  const closed = parseInstant(reply.created_at, 'created_at');
  const predicted = isSatisfied(predicate, closed, closed);
  assert.equal(contains(windows(predicate, closed), closed), predicted);

  const { result } = xdr.TransactionResult.fromXDR(reply.result_xdr, 'base64');
  const claimResult = result.results[1].tr.claimClaimableBalanceResult.type;
  const observed = claimResult === 'claimClaimableBalanceSuccess' ? 'claimed'
    : claimResult === 'claimClaimableBalanceCannotClaim' ? 'refused' : claimResult;
  assert.equal(observed, predicted ? 'claimed' : 'refused', `${check.name}: network disagrees with the model`);
  assert.equal(observed, check.outcome);
  console.log(`  ok  ${check.name}: network ${observed}, model agrees (${check.transactionHash.slice(0, 8)}…)`);
}

console.log(`PASS ${record.balances.length} balances and ${record.checks.length} on-chain boundary checks`);
