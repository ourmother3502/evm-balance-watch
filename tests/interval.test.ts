import test from 'node:test';
import assert from 'node:assert/strict';

import { parseArgs } from '../src/watch.ts';

const ADDRESS = '0x0000000000000000000000000000000000000001';

test('parseArgs rejects intervals under 250 ms', () => {
  assert.throws(
    () => parseArgs([ADDRESS, '--interval', '249']),
    /--interval must be at least 250/,
  );
});

test('parseArgs accepts the 250 ms boundary', () => {
  const options = parseArgs([ADDRESS, '--interval', '250']);
  assert.equal(options.intervalMs, 250);
});
