import { fetchBalance, isAddress } from './rpc.ts';

export interface WatchOptions {
  address: string;
  rpcUrl: string;
  intervalMs: number;
  iterations: number;
}

export interface WatchEvent {
  iteration: number;
  balance: bigint;
  delta: bigint | null;
}

export type BalanceReader = (rpcUrl: string, address: string) => Promise<bigint>;
export type Sleeper = (milliseconds: number) => Promise<void>;
export type EventSink = (event: WatchEvent) => void;

function readInteger(flag: string, raw: string): number {
  if (!/^\d+$/.test(raw)) {
    throw new Error(`${flag} expects a non-negative integer`);
  }
  const value = Number(raw);
  if (!Number.isSafeInteger(value)) {
    throw new Error(`${flag} is too large`);
  }
  return value;
}

export function parseArgs(argv: string[]): WatchOptions {
  let address = '';
  let rpcUrl = 'http://localhost:8545';
  let intervalMs = 5000;
  let iterations = 0;

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === '--rpc') {
      index += 1;
      if (index >= argv.length) throw new Error('--rpc requires a value');
      rpcUrl = argv[index];
    } else if (arg === '--interval') {
      index += 1;
      if (index >= argv.length) throw new Error('--interval requires a value');
      intervalMs = readInteger('--interval', argv[index]);
    } else if (arg === '--iterations') {
      index += 1;
      if (index >= argv.length) throw new Error('--iterations requires a value');
      iterations = readInteger('--iterations', argv[index]);
    } else if (arg.startsWith('--')) {
      throw new Error(`unknown flag: ${arg}`);
    } else if (address === '') {
      address = arg;
    } else {
      throw new Error(`unexpected argument: ${arg}`);
    }
  }

  if (address === '') throw new Error('missing address');
  if (!isAddress(address)) throw new Error(`invalid address: ${address}`);
  if (intervalMs < 250) throw new Error('--interval must be at least 250');
  return { address, rpcUrl, intervalMs, iterations };
}

export function formatWei(value: bigint): string {
  return value.toString();
}

export function describeDelta(delta: bigint | null): string {
  if (delta === null) return 'initial';
  if (delta > 0n) return `+${delta.toString()}`;
  return delta.toString();
}

export function defaultSleep(milliseconds: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, milliseconds);
  });
}

export async function runWatch(
  options: WatchOptions,
  readBalance: BalanceReader = fetchBalance,
  sleep: Sleeper = defaultSleep,
  sink: EventSink = () => undefined,
): Promise<WatchEvent[]> {
  const events: WatchEvent[] = [];
  let previous: bigint | null = null;
  let iteration = 0;

  while (options.iterations === 0 || iteration < options.iterations) {
    iteration += 1;
    const balance = await readBalance(options.rpcUrl, options.address);
    const delta = previous === null ? null : balance - previous;
    const event = { iteration, balance, delta };
    events.push(event);
    sink(event);
    previous = balance;
    if (options.iterations !== 0 && iteration >= options.iterations) break;
    await sleep(options.intervalMs);
  }

  return events;
}
