// Agent orchestration + new-pool scout.
import { createClient } from './coingecko-client.js';
import { buildMemo, assess, median } from './memo.js';
import { isValidSolanaAddress } from './solana.js';

// Curated Solana-ecosystem peers for the median comparison.
export const DEFAULT_PEERS = ['raydium', 'pyth-network', 'jito-governance-token'];

async function memoParts(meta, client) {
  const [market, pools, info, peers] = await Promise.all([
    client.market(meta.id),
    client.pools(meta.id, meta.address),
    client.tokenInfo(meta.id, meta.address),
    client.categoryPeers(meta.id, meta.peers ?? DEFAULT_PEERS),
  ]);
  const sources = [market.source, pools.source, info.source, peers.source];
  const { verdict, verdict_en, flags, topPool } = assess({
    market: market.data, pools: pools.data, info: info.data,
  });
  const peerRows = peers.data.filter((p) => p.id !== meta.id);
  return {
    meta,
    mode: sources[0].mode,
    verdict,
    verdict_en,
    flags,
    market: market.data,
    top_pool: topPool,
    pool_count: client.poolCount ?? pools.data.length,
    pools: [...pools.data]
      .sort((a, b) => (b.reserve_in_usd ?? -1) - (a.reserve_in_usd ?? -1))
      .slice(0, 5),
    info: info.data,
    peer_median_mcap: median(peerRows.map((p) => p.market_cap)),
    peer_count: peerRows.length,
    sources,
    memo_markdown: buildMemo({ meta, market, pools, info, peers, sources, poolCount: client.poolCount ?? pools.data.length }),
  };
}

export async function memoFor(id, client = createClient()) {
  return (await memoStructured(id, client)).memo_markdown;
}

export async function memoStructured(id, client = createClient()) {
  const meta = client.tokenMeta(id);
  if (!meta) {
    throw new Error(
      `Unknown token id: ${id}. Try jupiter-exchange-solana, or pass a Solana mint address in live mode.`,
    );
  }
  return memoParts(meta, client);
}

// Any Solana mint: resolve identity via CoinGecko contract endpoint (live),
// then run the same memo pipeline. Category falls back to solana-ecosystem.
export async function memoForAddress(address, client = createClient()) {
  if (!isValidSolanaAddress(address)) throw new Error('Not a valid Solana address (base58, 32–44 chars).');
  if (!client.live) {
    throw new Error('Mint-address lookup needs live mode (COINGECKO_API_KEY). Snapshot/mock cover the demo token.');
  }
  const { data } = await client.contract(address.trim());
  if (!data?.id) throw new Error('CoinGecko has no coin for that Solana mint address.');
  return memoParts(
    { id: data.id, symbol: data.symbol ?? '?', name: data.name ?? data.id, address: address.trim(), category: 'Solana ecosystem', peers: DEFAULT_PEERS.filter((p) => p !== data.id) },
    client,
  );
}

// Scout: new Solana pools above a liquidity floor become memo candidates.
export async function scoutNewPools({ minLiquidityUsd = 50_000 } = {}, client = createClient()) {
  const { data, source } = await client.newPools();
  const candidates = data
    .filter((p) => (p.reserve_in_usd ?? 0) >= minLiquidityUsd)
    .sort((a, b) => b.reserve_in_usd - a.reserve_in_usd);
  const newest = [...data]
    .sort((a, b) => String(b.pool_created_at ?? '').localeCompare(String(a.pool_created_at ?? '')))
    .slice(0, 8);
  return { candidates, newest, source, scanned: client.newPoolCount ?? data.length, min_liquidity_usd: minLiquidityUsd };
}
