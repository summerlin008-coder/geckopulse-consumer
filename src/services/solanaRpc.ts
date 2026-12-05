import { isValidSolanaAddress } from '../engine/formatters';
import type { SolanaMintSafety } from '../engine/types';

export const DEFAULT_SOLANA_RPC_URL =
  import.meta.env.VITE_SOLANA_RPC_URL || 'https://solana-rpc.publicnode.com';

const SPL_TOKEN_PROGRAM = 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA';
const TOKEN_2022_PROGRAM = 'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb';

interface RpcResponse<T> {
  jsonrpc: string;
  id: number;
  result?: T;
  error?: { code: number; message: string };
}

async function rpcCall<T>(
  rpcUrl: string,
  method: string,
  params: unknown[]
): Promise<T> {
  const response = await fetch(rpcUrl, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
  });
  if (!response.ok) {
    throw new Error(`Solana RPC HTTP ${response.status}`);
  }
  const payload = (await response.json()) as RpcResponse<T>;
  if (payload.error) {
    throw new Error(`Solana RPC error: ${payload.error.message}`);
  }
  if (payload.result === undefined) {
    throw new Error('Empty Solana RPC response');
  }
  return payload.result;
}

export async function fetchSolanaSlot(rpcUrl = DEFAULT_SOLANA_RPC_URL): Promise<number> {
  return rpcCall<number>(rpcUrl, 'getSlot', []);
}

export async function fetchSolanaBalanceSol(
  walletAddress: string,
  rpcUrl = DEFAULT_SOLANA_RPC_URL
): Promise<{ lamports: number; sol: number; slot: number }> {
  if (!isValidSolanaAddress(walletAddress)) {
    throw new Error('Enter a valid Solana wallet address (32–44 base58 characters).');
  }
  const res = await rpcCall<{ context: { slot: number }; value: number }>(
    rpcUrl,
    'getBalance',
    [walletAddress.trim()]
  );
  return {
    lamports: res.value,
    sol: res.value / 1_000_000_000,
    slot: res.context.slot,
  };
}

interface JsonParsedMintAccount {
  context: { slot: number };
  value: {
    owner: string;
    data: {
      program?: string;
      parsed?: {
        type?: string;
        info?: {
          decimals?: number;
          freezeAuthority?: string | null;
          mintAuthority?: string | null;
          isInitialized?: boolean;
          supply?: string;
          extensions?: Array<{ extension: string }>;
        };
      };
    };
  } | null;
}

export async function fetchSolanaMintSafety(
  mintAddress: string,
  isRegulatedHint = false,
  rpcUrl = DEFAULT_SOLANA_RPC_URL
): Promise<SolanaMintSafety> {
  const cleanMint = mintAddress.trim();
  if (!isValidSolanaAddress(cleanMint)) {
    throw new Error('Invalid Solana token mint address.');
  }

  const account = await rpcCall<JsonParsedMintAccount>(rpcUrl, 'getAccountInfo', [
    cleanMint,
    { encoding: 'jsonParsed' },
  ]);

  if (!account.value) {
    throw new Error('No Solana account found at that address.');
  }

  const owner = account.value.owner;
  const isToken2022 = owner === TOKEN_2022_PROGRAM;
  const tokenProgram: SolanaMintSafety['tokenProgram'] = isToken2022
    ? 'token-2022'
    : owner === SPL_TOKEN_PROGRAM
      ? 'spl-token'
      : 'unknown';

  const parsedInfo = account.value.data?.parsed?.info;
  if (!parsedInfo || account.value.data?.parsed?.type !== 'mint') {
    throw new Error('This Solana address is not an SPL Token Mint.');
  }

  const extensions = (parsedInfo.extensions ?? []).map((e) => e.extension);
  const hasRegulatedStockExtensions =
    extensions.includes('scaledUiAmountConfig') ||
    extensions.includes('pausableConfig') ||
    extensions.includes('permanentDelegate');

  return {
    mintAddress: cleanMint,
    tokenProgram,
    isToken2022,
    mintAuthority: parsedInfo.mintAuthority ?? null,
    freezeAuthority: parsedInfo.freezeAuthority ?? null,
    supplyRaw: parsedInfo.supply ?? null,
    decimals: parsedInfo.decimals ?? null,
    extensions,
    rpcSlot: account.context.slot,
    verifiedOnChain: true,
    isRegulatedIssuerAsset: isRegulatedHint || hasRegulatedStockExtensions,
  };
}
