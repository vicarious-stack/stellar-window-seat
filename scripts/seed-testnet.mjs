// One-time maintenance script: creates this project's Testnet claimable balances from
// testnet/plan.json and writes testnet/record.json. Judges do not need to run it.
//
// Signing is delegated to the Stellar CLI so no secret key passes through this script:
//   stellar keys generate <alias> --network testnet --secure-store
//   fund the address with Friendbot, then: node --experimental-strip-types scripts/seed-testnet.mjs <alias>
// Set STELLAR_CLI if `stellar` is not on PATH.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { Account, Asset, BASE_FEE, Claimant, Networks, Operation, TransactionBuilder } from '@stellar/stellar-sdk';
import { HORIZON } from '../src/horizon.ts';
import { parsePredicate } from '../src/predicate.ts';
import { toXdr } from './xdr-predicate.mjs';

const RECORD = new URL('../testnet/record.json', import.meta.url);
const plan = JSON.parse(readFileSync(new URL('../testnet/plan.json', import.meta.url), 'utf8'));
const alias = process.argv[2];
const cli = process.env.STELLAR_CLI ?? 'stellar';
if (!alias) throw new Error('Pass the Stellar CLI key alias to sign with.');
if (existsSync(RECORD) && !process.argv.includes('--force')) {
  throw new Error('testnet/record.json already exists. Pass --force to create a new set.');
}

const address = execFileSync(cli, ['keys', 'address', alias], { encoding: 'utf8' }).trim();
const account = await (await fetch(`${HORIZON}/accounts/${address}`)).json();
let sequence = BigInt(account.sequence);

function build(operations) {
  const builder = new TransactionBuilder(new Account(address, String(sequence)), {
    fee: String(Number(BASE_FEE) * 10),
    networkPassphrase: Networks.TESTNET,
  });
  for (const operation of operations) builder.addOperation(operation);
  return builder.setTimeout(120).build();
}

const create = (predicate) => Operation.createClaimableBalance({
  asset: Asset.native(),
  amount: '1',
  claimants: [new Claimant(address, toXdr(parsePredicate(predicate)))],
});

/** Signs and submits. A transaction whose operations fail is still recorded on the ledger. */
async function submit(transaction) {
  const signed = execFileSync(cli, ['tx', 'sign', '--sign-with-key', alias, '--network', 'testnet'], {
    input: transaction.toXDR(),
    encoding: 'utf8',
  }).trim();
  const response = await fetch(`${HORIZON}/transactions`, {
    method: 'POST',
    body: new URLSearchParams({ tx: signed }),
  });
  const body = await response.json();
  const hash = Buffer.from(transaction.hash()).toString('hex');
  const codes = body.extras?.result_codes;
  if (!response.ok && codes?.transaction !== 'tx_failed') {
    throw new Error(`Submission failed: ${JSON.stringify(codes ?? body)}`);
  }
  sequence += 1n;
  return { hash, ok: response.ok, operations: codes?.operations ?? [] };
}

const creation = build(plan.balances.map((item) => create(item.predicate)));
const balanceIds = plan.balances.map((_, index) => creation.getClaimableBalanceId(index));
const created = await submit(creation);
if (!created.ok) throw new Error(`Creating the balances failed: ${created.operations.join(', ')}`);
console.log(`created ${balanceIds.length} balances in ${created.hash}`);
const balances = plan.balances.map((item, index) => ({
  ...item,
  balanceId: balanceIds[index],
  transactionHash: created.hash,
}));

const checks = [];
for (const item of plan.checks) {
  // Create and claim in one transaction: both run at the same ledger close time, so a relative
  // duration of zero tests the exact endpoint second.
  const balanceId = build([create(item.predicate)]).getClaimableBalanceId(0);
  const result = await submit(build([create(item.predicate), Operation.claimClaimableBalance({ balanceId })]));
  const outcome = result.ok ? 'claimed' : 'refused';
  if (!result.ok && !result.operations.includes('op_cannot_claim')) {
    throw new Error(`${item.name}: unexpected failure ${result.operations.join(', ')}`);
  }
  console.log(`${outcome === item.outcome ? 'as predicted' : 'DIFFERS'}: ${item.name} -> ${outcome} ${result.hash}`);
  checks.push({ name: item.name, predicate: item.predicate, outcome, balanceId, transactionHash: result.hash });
}

writeFileSync(RECORD, JSON.stringify({ network: 'Stellar Testnet', account: address, balances, checks }, null, 2) + '\n');
console.log('wrote testnet/record.json');
