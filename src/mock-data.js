// Mock data shaped like CoinGecko Pro API responses.
// Values are illustrative ONLY (labelled MOCK everywhere they surface).
// Replaced by live calls once COINGECKO_API_KEY is set.

export const MOCK_TOKENS = {
  'jupiter-exchange-solana': {
    id: 'jupiter-exchange-solana',
    symbol: 'jup',
    name: 'Jupiter',
    address: 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN',
    category: 'Solana ecosystem',
    market: { current_price: 0.62, market_cap: 1_850_000_000, total_volume: 96_000_000, price_change_percentage_24h: 3.4, price_change_percentage_7d_in_currency: 11.2 },
    pools: [
      { name: 'JUP / SOL', dex: 'raydium', reserve_in_usd: 18_400_000, volume_24h_usd: 9_200_000, pool_created_at: '2024-01-31T00:00:00Z' },
      { name: 'JUP / USDC', dex: 'orca', reserve_in_usd: 7_900_000, volume_24h_usd: 3_100_000, pool_created_at: '2024-02-02T00:00:00Z' },
    ],
    info: { holders: 412_000 },
    peers: [
      { id: 'raydium', symbol: 'ray', market_cap: 640_000_000, total_volume: 58_000_000 },
      { id: 'pyth-network', symbol: 'pyth', market_cap: 720_000_000, total_volume: 41_000_000 },
      { id: 'jito-governance-token', symbol: 'jto', market_cap: 540_000_000, total_volume: 36_000_000 },
    ],
  },
  'thin-example-token': {
    id: 'thin-example-token',
    symbol: 'thin',
    name: 'Thin Example (mock)',
    address: 'Thin111111111111111111111111111111111111111',
    category: 'Solana ecosystem',
    market: { current_price: 0.0041, market_cap: 2_300_000, total_volume: 38_000, price_change_percentage_24h: -18.6, price_change_percentage_7d_in_currency: -42.0 },
    pools: [
      { name: 'THIN / SOL', dex: 'raydium', reserve_in_usd: 21_000, volume_24h_usd: 6_500, pool_created_at: '2026-12-10T00:00:00Z' },
    ],
    info: { holders: 312 },
    peers: [
      { id: 'raydium', symbol: 'ray', market_cap: 640_000_000, total_volume: 58_000_000 },
      { id: 'pyth-network', symbol: 'pyth', market_cap: 720_000_000, total_volume: 41_000_000 },
    ],
  },
};

export const MOCK_NEW_POOLS = [
  { name: 'NEW1 / SOL', dex: 'raydium', reserve_in_usd: 145_000, volume_24h_usd: 88_000, pool_created_at: '2026-12-12T01:00:00Z', token_id: 'new1-example' },
  { name: 'DUST / SOL', dex: 'orca', reserve_in_usd: 900, volume_24h_usd: 40, pool_created_at: '2026-12-12T02:00:00Z', token_id: 'dust-example' },
  { name: 'NEW2 / USDC', dex: 'meteora', reserve_in_usd: 62_000, volume_24h_usd: 21_000, pool_created_at: '2026-12-11T20:00:00Z', token_id: 'new2-example' },
];
