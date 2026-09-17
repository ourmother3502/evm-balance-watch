# evm-balance-watch

A small academic exercise in watching an EVM-style address balance without a full node. The tool polls a JSON-RPC endpoint for `eth_getBalance` and prints the change in wei between samples.

## Behaviour

- Accepts one address argument in `0x`-prefixed, 40-hex-character form.
- Sends JSON-RPC `eth_getBalance` with the `latest` block tag.
- Treats the first sample as a baseline; later samples report signed deltas.
- Supports `--rpc`, `--interval` (milliseconds), and `--iterations` (0 means until interrupted).
- Rejects malformed addresses, unsupported URL schemes, and intervals below 250 ms.
- Uses only Node 22 built-ins and erasable TypeScript syntax.

## Usage

```sh
npm run wwatch -- 0x0000000000000000000000000000000000000000 \
  --rpc http://localhost:8545 \
  --interval 1000 \
  --iterations 3
```

Sample output:

```text
1 balance=100 wei delta=initial
2 balance=150 wei delta=+50
3 balance=120 wei delta=-30
```

## Caveats

- The stub endpoint is expected to answer synchronously with a hex quantity.
- No retry or backoff is built in; a single failed request ends the run.
- Balances are printed in wei, not ether, to avoid floating-point rounding.
- This is a watcher, not an indexer: history is kept only in memory.

## Tests

```sh
npm test
```
