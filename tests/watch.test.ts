import test from 'node:test';
import assert from 'node:assert/strict';

import { fetchBalance, isAddress, parseHexWei, validateRpcUrl } from '../src/rpc.ts';
import {
  describeDelta,
  formatWei,
  parseArgs,
  runWatch,
  type WatchEvent,
} from '../src/watch.ts';

const ADDRESS = '0x0000000000000000000000000000000000000001';

test('isAddress accepts a 40-hex address', () => {
  assert.equal(isAddress(ADDRESS), true);
  assert.equal(isAddress('0x123'), false);
  assert.equal(isAddress('0000000000000000000000000000000000000001'), false);
});

test('parseHexWei converts hex quantities', () => {
  assert.equal(parseHexWei('0x0'), 0n);
  assert.equal(parseHexWei('0x10'), 16n);
  assert.throws(() => parseHexWei('10'), /invalid hex quantity/);
});

test('validateRpcUrl keeps http and rejects file', () => {
  assert.match(validateRpcUrl('http://localhost:8545'), /^http:\/\/localhost:8545\/?$/);
  assert.throws(() => validateRpcUrl('file:///tmp/rpc'), /unsupported rpc protocol/);
});

test('parseArgs applies defaults and overrides', () => {
  const defaults = parseArgs([ADDRESS]);
  assert.equal(defaults.address, ADDRESS);
  assert.equal(defaults.rpcUrl, 'http://localhost:8545');
  assert.equal(defaults.intervalMs, 5000);
  assert.equal(defaults.iterations, 0);

  const custom = parseArgs([
    ADDRESS,
    '--rpc',
    'http://127.0.0.1:9000',
    '--interval',
    '750',
    '--iterations',
    '3',
  ]);
  assert.equal(custom.rpcUrl, 'http://127.0.0.1:9000');
  assert.equal(custom.intervalMs, 750);
  assert.equal(custom.iterations, 3);
});

test('parseArgs rejects unsafe input', () => {
  assert.throws(() => parseArgs([]), /missing address/);
  assert.throws(() => parseArgs(['0x123']), /invalid address/);
  assert.throws(() => parseArgs([ADDRESS, '--interval', '100']), /at least 250/);
  assert.throws(() => parseArgs([ADDRESS, '--interval', 'soon']), /non-negative integer/);
  assert.throws(() => parseArgs([ADDRESS, '--unknown']), /unknown flag/);
});

test('fetchBalance posts eth_getBalance and parses the result', async () => {
  let requestBody = '';
  const fakeFetch = async (
    url: string,
    init?: { method?: string; headers?: Record<string, string>; body?: string },
  ) => {
    assert.equal(url, 'http://localhost:8545/');
    assert.equal(init?.method, 'POST');
    requestBody = init?.body ?? '';
    return {
      ok: true,
      status: 200,
      json: async () => ({ jsonrpc: '2.0', id: 1, result: '0x2a' }),
    };
  };

  const balance = await fetchBalance('http://localhost:8545', ADDRESS, fakeFetch);
  assert.equal(balance, 42n);
  const parsed = JSON.parse(requestBody) as {
    method: string;
    params: [string, string];
  };
  assert.equal(parsed.method, 'eth_getBalance');
  assert.deepEqual(parsed.params, [ADDRESS, 'latest']);
});

test('fetchBalance surfaces rpc errors', async () => {
  const fakeFetch = async () => ({
    ok: true,
    status: 200,
    json: async () => ({ error: { code: -32000, message: 'stub unavailable' } }),
  });
  await assert.rejects(
    () => fetchBalance('http://localhost:8545', ADDRESS, fakeFetch),
    /rpc error -32000: stub unavailable/,
  );
});

test('runWatch records signed deltas and stops after iterations', async () => {
  const samples = [100n, 150n, 120n];
  let index = 0;
  const events: WatchEvent[] = [];
  const readBalance = async () => {
    const value = samples[index];
    index += 1;
    return value;
  };
  const sleep = async () => undefined;

  const result = await runWatch(
    { address: ADDRESS, rpcUrl: 'http://localhost:8545', intervalMs: 250, iterations: 3 },
    readBalance,
    sleep,
    (event) => events.push(event),
  );

  assert.equal(result.length, 3);
  assert.deepEqual(
    events.map((event) => event.delta),
    [null, 50n, -30n],
  );
  assert.equal(formatWei(120n), '120');
  assert.equal(describeDelta(null), 'initial');
  assert.equal(describeDelta(50n), '+50');
  assert.equal(describeDelta(-30n), '-30');
});
