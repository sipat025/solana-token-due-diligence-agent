// CoinGecko Pro API client with mock + live-snapshot fallbacks.
// Live mode needs COINGECKO_API_KEY (Analyst plan). Without a key the
// server can serve a timestamped snapshot of real API responses, and
// without either, clearly-labelled mock data — the demo always runs.
//
// Live field shapes verified against the Analyst API on 12–13 Dec 2026:
// - /coins/markets rows: current_price, market_cap, total_volume, and with
//   price_change_percentage=24h,7d the change fields arrive as
//   price_change_percentage_24h_in_currency / _7d_in_currency.
// - onchain pools: attributes.reserve_in_usd is a string (or null),
//   24h volume lives at attributes.volume_usd.h24 (string), and the DEX
//   id lives at relationships.dex.data.id (not in attributes).
// - token info: attributes.holders is an object
//   { count, distribution_percentage: { top_10, ... }, last_updated },
//   plus mint_authority / freeze_authority / is_honeypot security fields.
import { MOCK_TOKENS, MOCK_NEW_POOLS } from './mock-data.js';

const BASE = 'https://pro-api.coingecko.com/api/v3';
const NETWORK = 'solana';

const num = (v) => (v == null || v === '' ? null : Number.isFinite(Number(v)) ? Number(v) : null);

// Normalise a live pool row (or a mock pool) to one shape for memo/scout.
export function normalizePool(pool) {
  const a = pool?.attributes ?? pool ?? {};
  return {
    name: a.name ?? null,
    address: a.address ?? null,
    dex: pool?.relationships?.dex?.data?.id ?? a.dex ?? null,
    reserve_in_usd: num(a.reserve_in_usd),
    volume_24h_usd: num(a.volume_usd?.h24 ?? a.volume_24h_usd),
    pool_created_at: a.pool_created_at ?? null,
  };
}

// Normalise token info: holders object -> count + top-10 concentration.
export function normalizeInfo(attrs) {
  if (!attrs) return null;
  const holders = attrs.holders;
  return {
    holders: typeof holders === 'object' && holders !== null ? num(holders.count) : num(holders),
    holder_top10_pct: num(holders?.distribution_percentage?.top_10),
    holders_updated_at: holders?.last_updated ?? null,
    mint_authority: attrs.mint_authority ?? null,
    freeze_authority: attrs.freeze_authority ?? null,
    is_honeypot: attrs.is_honeypot ?? null,
  };
}

// Normalise a /coins/markets row (24h field name differs by query params).
export function normalizeMarket(row) {
  if (!row) return null;
  return {
    id: row.id ?? null,
    symbol: row.symbol ?? null,
    name: row.name ?? null,
    current_price: num(row.current_price),
    market_cap: num(row.market_cap),
    total_volume: num(row.total_volume),
    price_change_percentage_24h: num(
      row.price_change_percentage_24h_in_currency ?? row.price_change_percentage_24h,
    ),
    price_change_percentage_7d_in_currency: num(row.price_change_percentage_7d_in_currency),
    last_updated: row.last_updated ?? null,
  };
}

export function createClient({ apiKey = process.env.COINGECKO_API_KEY, snapshot = null } = {}) {
  const mode = apiKey ? 'LIVE' : snapshot ? 'LIVE-SNAPSHOT' : 'MOCK';
  const live = mode === 'LIVE';
  const source = (endpoint, fetchedAt) => ({
    endpoint,
    mode,
    fetched_at: fetchedAt ?? new Date().toISOString(),
  });
  const snapSource = (key, endpoint) =>
    source(snapshot?.sources?.[key]?.endpoint ?? endpoint, snapshot?.sources?.[key]?.fetched_at);

  async function get(path) {
    const res = await fetch(`${BASE}${path}`, {
      headers: { 'x-cg-pro-api-key': apiKey, accept: 'application/json' },
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) throw new Error(`CoinGecko ${path} -> HTTP ${res.status}`);
    return res.json();
  }

  return {
    mode,
    live,
    poolCount: snapshot?.pool_count ?? null,
    newPoolCount: snapshot?.new_pool_count ?? null,

    // GET /coins/markets?vs_currency=usd&ids={id}&price_change_percentage=24h,7d
    async market(id) {
      const endpoint = `/coins/markets?vs_currency=usd&ids=${encodeURIComponent(id)}&price_change_percentage=24h,7d`;
      if (snapshot) return { data: normalizeMarket(snapshot.market), source: snapSource('market', endpoint) };
      if (!live) return { data: normalizeMarket(MOCK_TOKENS[id]?.market ?? null), source: source(endpoint) };
      const rows = await get(endpoint);
      return { data: normalizeMarket(rows[0] ?? null), source: source(endpoint) };
    },

    // GET /onchain/networks/solana/tokens/{address}/pools
    async pools(id, address) {
      const endpoint = `/onchain/networks/${NETWORK}/tokens/${encodeURIComponent(address)}/pools`;
      if (snapshot) return { data: (snapshot.pools ?? []).map(normalizePool), source: snapSource('pools', endpoint) };
      if (!live) return { data: (MOCK_TOKENS[id]?.pools ?? []).map(normalizePool), source: source(endpoint) };
      const json = await get(endpoint);
      return { data: (json.data ?? []).map(normalizePool), source: source(endpoint) };
    },

    // GET /onchain/networks/solana/tokens/{address}/info (holders/metadata)
    async tokenInfo(id, address) {
      const endpoint = `/onchain/networks/${NETWORK}/tokens/${encodeURIComponent(address)}/info`;
      if (snapshot) return { data: normalizeInfo(snapshot.info), source: snapSource('info', endpoint) };
      if (!live) return { data: normalizeInfo(MOCK_TOKENS[id]?.info ?? null), source: source(endpoint) };
      const json = await get(endpoint);
      return { data: normalizeInfo(json.data?.attributes ?? null), source: source(endpoint) };
    },

    // GET /coins/markets?vs_currency=usd&ids={peerIds}
    // Curated Solana-ecosystem peer set: the raw solana-ecosystem category
    // top-10 is dominated by bridged stablecoins (verified live 13 Dec
    // 2026), which makes a meaningless median for a DEX token.
    async categoryPeers(id, peerIds) {
      const ids = Array.isArray(peerIds) ? peerIds.join(',') : peerIds;
      const endpoint = `/coins/markets?vs_currency=usd&ids=${encodeURIComponent(ids)}&price_change_percentage=24h,7d`;
      if (snapshot) return { data: (snapshot.peers ?? []).map(normalizeMarket), source: snapSource('peers', endpoint) };
      if (!live) return { data: (MOCK_TOKENS[id]?.peers ?? []).map(normalizeMarket), source: source(endpoint) };
      const rows = await get(endpoint);
      return { data: rows.map(normalizeMarket), source: source(endpoint) };
    },

    // GET /onchain/networks/solana/new_pools
    async newPools() {
      const endpoint = `/onchain/networks/${NETWORK}/new_pools`;
      if (snapshot) return { data: (snapshot.new_pools ?? []).map(normalizePool), source: snapSource('new_pools', endpoint) };
      if (!live) return { data: MOCK_NEW_POOLS.map(normalizePool), source: source(endpoint) };
      const json = await get(endpoint);
      return { data: (json.data ?? []).map(normalizePool), source: source(endpoint) };
    },

    // GET /coins/solana/contract/{address} — resolve a mint to a coin id.
    async contract(address) {
      const endpoint = `/coins/${NETWORK}/contract/${encodeURIComponent(address)}`;
      if (!live) return { data: null, source: source(endpoint) };
      const json = await get(endpoint);
      return {
        data: {
          id: json.id ?? null,
          symbol: json.symbol ?? null,
          name: json.name ?? null,
          categories: json.categories ?? [],
        },
        source: source(endpoint),
      };
    },

    tokenMeta(id) {
      if (snapshot?.meta?.id === id) return snapshot.meta;
      const t = MOCK_TOKENS[id];
      return t ? { id: t.id, symbol: t.symbol, name: t.name, address: t.address, category: t.category } : null;
    },
  };
}
