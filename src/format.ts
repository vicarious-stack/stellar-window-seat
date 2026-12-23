import type { Interval } from './intervals.ts';

// JavaScript dates and four-digit years stop here; later ledger times are shown as raw seconds.
const LAST_PRINTABLE = 253402300799n; // 9999-12-31T23:59:59Z

export function formatTime(time: bigint): string {
  if (time > LAST_PRINTABLE) return `epoch ${time}`;
  return new Date(Number(time) * 1000).toISOString().replace('.000Z', 'Z');
}

export function formatDuration(seconds: bigint): string {
  if (seconds === 0n) return '0 seconds';
  const parts: string[] = [];
  let rest = seconds;
  for (const [unit, size] of [['day', 86400n], ['hour', 3600n], ['minute', 60n], ['second', 1n]] as const) {
    const count = rest / size;
    rest %= size;
    if (count > 0n) parts.push(`${count} ${unit}${count === 1n ? '' : 's'}`);
  }
  return parts.join(' ');
}

export function formatWindow({ from, to }: Interval): string {
  return to === null ? `from ${formatTime(from)}, no end` : `${formatTime(from)} up to ${formatTime(to)}`;
}

export function formatWindows(list: readonly Interval[]): string {
  return list.length === 0 ? 'never' : list.map(formatWindow).join('; ');
}
