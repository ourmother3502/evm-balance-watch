export type FetchLike = (
  input: string,
  init?: { method?: string; headers?: Record<string, string>; body?: string },
) => Promise<{ ok: boolean; status: number; json(): Promise<unknown> }>;

export interface RpcError {
  code: number;
  message: string;
}

export interface BalancePayload {
  jsonrpc?: string;
  id?: number;
  result?: string;
  error?: RpcError;
}

export function isAddress(value: string): boolean {
  return /^0x[0-9a-fA-F]{40}$/.test(value);
}

export function parseHexWei(value: string): bigint {
  if (!/^0x[0-9a-fA-F]+$/.test(value)) {
    throw new Error(`invalid hex quantity: ${value}`);
  }
  return BigInt(value);
}

export function validateRpcUrl(value: string): string {
  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    throw new Error(`invalid rpc url: ${value}`);
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error(`unsupported rpc protocol: ${parsed.protocol}`);
  }
  return parsed.toString();
}

export async function fetchBalance(
  rpcUrl: string,
  address: string,
  fetchImpl: FetchLike = fetch,
): Promise<bigint> {
  if (!isAddress(address)) {
    throw new Error(`invalid address: ${address}`);
  }
  const endpoint = validateRpcUrl(rpcUrl);
  const body = JSON.stringify({
    jsonrpc: '2.0',
    id: 1,
    method: 'eth_getBalance',
    params: [address, 'latest'],
  });
  const response = await fetchImpl(endpoint, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body,
  });
  if (!response.ok) {
    throw new Error(`rpc http ${response.status}`);
  }
  const payload = (await response.json()) as BalancePayload;
  if (payload.error) {
    throw new Error(`rpc error ${payload.error.code}: ${payload.error.message}`);
  }
  if (typeof payload.result !== 'string') {
    throw new Error('rpc result missing');
  }
  return parseHexWei(payload.result);
}
