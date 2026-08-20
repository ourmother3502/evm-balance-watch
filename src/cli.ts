#!/usr/bin/env -S node --experimental-strip-types
import { fetchBalance } from './rpc.ts';
import { describeDelta, formatWei, parseArgs, runWatch } from './watch.ts';

function usage(): string {
  return [
    'usage: wwatch <address> [--rpc URL] [--interval MS] [--iterations N]',
    '',
    '  address      0x-prefixed 40-hex-character account address',
    '  --rpc        JSON-RPC endpoint (default http://localhost:8545)',
    '  --interval   polling interval in milliseconds (default 5000)',
    '  --iterations sample count, 0 means until interrupted (default 0)',
  ].join('\n');
}

async function main(argv: string[]): Promise<number> {
  if (argv.includes('--help') || argv.includes('-h')) {
    console.log(usage());
    return 0;
  }

  try {
    const options = parseArgs(argv);
    await runWatch(options, fetchBalance, undefined, (event) => {
      console.log(
        `${event.iteration} balance=${formatWei(event.balance)} wei delta=${describeDelta(event.delta)}`,
      );
    });
    return 0;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`wwatch: ${message}`);
    console.error(usage());
    return 2;
  }
}

main(process.argv.slice(2)).then((code) => {
  process.exitCode = code;
});
