// Read-only access to claimable balances on the public Testnet Horizon server.
import { parseInstant, parsePredicate, PredicateError } from './predicate.ts';

export const HORIZON = 'https://horizon-testnet.stellar.org';

export interface Claimant {
  readonly destination: string;
  /** The predicate exactly as Horizon returned it. */
  readonly predicate: unknown;
}

export interface Balance {
  readonly id: string;
  readonly asset: string;
  readonly amount: string;
  /** Close time of the ledger that created the balance. */
  readonly created: bigint;
  readonly createdBy: string;
  readonly createdIn: string;
  /** False once the balance has been claimed or clawed back. */
  readonly exists: boolean;
  /** What the network stores now; for a removed balance, what the creating operation asked for. */
  readonly claimants: readonly Claimant[];
}

export class HorizonError extends Error {}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function text(value: unknown): string {
  if (typeof value !== 'string') throw new HorizonError('Horizon sent an unexpected reply.');
  return value;
}

function claimants(value: unknown): Claimant[] {
  if (!Array.isArray(value) || value.length === 0) throw new HorizonError('Horizon sent no claimants.');
  return value.map((item: unknown) => {
    if (!isRecord(item)) throw new HorizonError('Horizon sent an unexpected claimant.');
    try {
      parsePredicate(item.predicate);
    } catch (error) {
      if (error instanceof PredicateError) throw new HorizonError(`Unreadable predicate: ${error.message}`);
      throw error;
    }
    return { destination: text(item.destination), predicate: item.predicate };
  });
}

async function get(path: string, request: typeof fetch): Promise<unknown> {
  const response = await request(HORIZON + path, {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(10000),
  });
  if (response.status === 404) return null;
  if (!response.ok) throw new HorizonError(`Horizon request failed with status ${response.status}.`);
  return response.json();
}

export function isBalanceId(value: string): boolean {
  return /^0{8}[a-f0-9]{64}$/.test(value);
}

export async function loadBalance(id: string, request: typeof fetch = fetch): Promise<Balance> {
  if (!isBalanceId(id)) {
    throw new HorizonError('A balance ID is 72 hexadecimal characters starting with 00000000.');
  }
  const [entry, history] = await Promise.all([
    get(`/claimable_balances/${id}`, request),
    get(`/claimable_balances/${id}/operations?order=asc&limit=10`, request),
  ]);
  const embedded = isRecord(history) ? history._embedded : undefined;
  const records: unknown[] = isRecord(embedded) && Array.isArray(embedded.records) ? embedded.records : [];
  const creation = records.find((item) => isRecord(item) && item.type === 'create_claimable_balance');
  if (!isRecord(creation)) throw new HorizonError('Testnet Horizon has no record of that balance being created.');

  const current = isRecord(entry) ? entry : null;
  return {
    id,
    asset: text((current ?? creation).asset),
    amount: text((current ?? creation).amount),
    created: parseInstant(text(creation.created_at), 'created_at'),
    createdBy: text(creation.source_account),
    createdIn: text(creation.transaction_hash),
    exists: current !== null,
    claimants: claimants((current ?? creation).claimants),
  };
}
