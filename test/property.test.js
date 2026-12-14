// Property-based tests with a seeded RNG (no extra dependency):
// each property is asserted over hundreds of generated inputs, and the
// fixed seed makes any failure reproducible.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizePool, normalizeInfo, normalizeMarket } from '../src/coingecko-client.js';
import { assess, median } from '../src/memo.js';
import { isValidSolanaAddress } from '../src/solana.js';

function rng(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
}
const pick = (r, xs) => xs[Math.floor(r() * xs.length)];

test('property: normalizePool reserve is always null or a finite number', () => {
  const r = rng(42);
  for (let i = 0; i < 500; i++) {
    const reserve = pick(r, [null, undefined, '', '0', String(r() * 1e7), r() * 1e7, 'not-a-number']);
    const pool = normalizePool({ attributes: { name: 'X / SOL', reserve_in_usd: reserve } });
    assert.ok(pool.reserve_in_usd === null || Number.isFinite(pool.reserve_in_usd), `reserve=${reserve}`);
  }
});

test('property: normalizePool is idempotent on its own output', () => {
  const r = rng(7);
  for (let i = 0; i < 200; i++) {
    const once = normalizePool({
      attributes: {
        name: 'X / SOL', address: 'pool', reserve_in_usd: String(r() * 1e6),
        volume_usd: { h24: String(r() * 1e5) }, pool_created_at: '2026-01-01T00:00:00Z',
      },
      relationships: { dex: { data: { id: 'raydium' } } },
    });
    assert.deepEqual(normalizePool(once), once);
  }
});

test('property: normalizeInfo never invents holders', () => {
  const r = rng(99);
  for (let i = 0; i < 300; i++) {
    const info = normalizeInfo(pick(r, [
      null, {}, { holders: null }, { holders: Math.floor(r() * 1e6) },
      { holders: { count: Math.floor(r() * 1e6), distribution_percentage: { top_10: String(r() * 100) } } },
    ]));
    if (info === null) continue;
    assert.ok(info.holders === null || (Number.isFinite(info.holders) && info.holders >= 0));
    assert.ok(info.holder_top10_pct === null || (info.holder_top10_pct >= 0 && info.holder_top10_pct <= 100));
  }
});

test('property: median always lies between min and max', () => {
  const r = rng(1234);
  for (let i = 0; i < 300; i++) {
    const xs = Array.from({ length: 1 + Math.floor(r() * 12) }, () => r() * 1e9);
    const m = median(xs);
    assert.ok(m >= Math.min(...xs) && m <= Math.max(...xs));
    assert.equal(median([...xs].reverse()), m); // order does not matter
  }
  assert.equal(median([]), null);
  assert.equal(median([null, undefined]), null);
});

test('property: verdict is a pure function of flag count', () => {
  const r = rng(2026);
  for (let i = 0; i < 300; i++) {
    const pools = Array.from({ length: Math.floor(r() * 4) }, () => ({
      name: 'P', dex: 'raydium', reserve_in_usd: pick(r, [null, r() * 2e6]),
      pool_created_at: pick(r, ['2024-01-01T00:00:00Z', new Date().toISOString()]),
    }));
    const { verdict, flags } = assess({
      market: { market_cap: r() * 1e9, total_volume: r() * 1e8, price_change_percentage_7d_in_currency: (r() - 0.5) * 120 },
      pools,
      info: {
        holders: Math.floor(r() * 1e6), holder_top10_pct: r() * 100,
        mint_authority: pick(r, ['yes', 'no']), freeze_authority: pick(r, ['yes', 'no']),
        is_honeypot: pick(r, ['yes', 'no', 'unknown']),
      },
    });
    const expected = flags.length === 0 ? 'LAYAK DILIHAT' : flags.length <= 2 ? 'HATI-HATI' : 'HINDARI DULU';
    assert.equal(verdict, expected);
  }
});

test('property: Solana address validator accepts base58 32–44, rejects the rest', () => {
  const alphabet = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
  const r = rng(555);
  for (let i = 0; i < 300; i++) {
    const len = 32 + Math.floor(r() * 13);
    const addr = Array.from({ length: len }, () => alphabet[Math.floor(r() * alphabet.length)]).join('');
    assert.ok(isValidSolanaAddress(addr), addr);
    assert.ok(!isValidSolanaAddress(addr.slice(0, 31)));
    assert.ok(!isValidSolanaAddress(addr + '0'.repeat(20)));
    assert.ok(!isValidSolanaAddress('0' + addr.slice(1))); // 0 is not base58
  }
  assert.ok(isValidSolanaAddress('JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN'));
  assert.ok(!isValidSolanaAddress(''));
  assert.ok(!isValidSolanaAddress(null));
});

test('property: normalizeMarket maps both 24h field spellings', () => {
  const a = normalizeMarket({ current_price: '1.5', price_change_percentage_24h: 2 });
  const b = normalizeMarket({ current_price: 1.5, price_change_percentage_24h_in_currency: 2 });
  assert.equal(a.current_price, 1.5);
  assert.equal(a.price_change_percentage_24h, b.price_change_percentage_24h);
});
