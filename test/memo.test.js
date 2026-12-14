import { test } from 'node:test';
import assert from 'node:assert/strict';
import { memoFor, scoutNewPools } from '../src/agent.js';
import { normalizePool, normalizeInfo } from '../src/coingecko-client.js';

test('memo mock: verdict + angka tertaut sumber + label MOCK', async () => {
  const memo = await memoFor('jupiter-exchange-solana');
  assert.match(memo, /LAYAK DILIHAT/);
  assert.match(memo, /\[MOCK\] \/coins\/markets/);
  assert.match(memo, /CoinGecko/);
});

test('token tipis kena flag HINDARI DULU', async () => {
  const memo = await memoFor('thin-example-token');
  assert.match(memo, /HINDARI DULU/);
  assert.match(memo, /Likuiditas pool teratas tipis/);
});

test('scout menyaring pool di bawah ambang likuiditas', async () => {
  const { candidates, scanned } = await scoutNewPools();
  assert.equal(scanned, 3);
  assert.equal(candidates.length, 2);
});

test('normalisasi bentuk live terverifikasi 12 Des 2026', () => {
  // Pool: reserve string, volume di volume_usd.h24, dex di relationships.
  const pool = normalizePool({
    attributes: {
      name: 'JUP / SOL', address: 'pooladdr', reserve_in_usd: '1356853.0481',
      volume_usd: { h24: '918898.682533727' }, pool_created_at: '2024-03-19T03:11:43Z',
    },
    relationships: { dex: { data: { id: 'meteora' } } },
  });
  assert.equal(pool.reserve_in_usd, 1356853.0481);
  assert.equal(pool.volume_24h_usd, 918898.682533727);
  assert.equal(pool.dex, 'meteora');
  // Reserve null (pool baru) tetap null, bukan NaN.
  assert.equal(normalizePool({ attributes: { name: 'X / SOL', reserve_in_usd: null } }).reserve_in_usd, null);
  // Info: holders objek {count, distribution_percentage.top_10}.
  const info = normalizeInfo({
    holders: { count: 824501, distribution_percentage: { top_10: '64.7094' }, last_updated: '2026-12-12T04:04:18Z' },
    mint_authority: 'no', freeze_authority: 'no', is_honeypot: 'unknown',
  });
  assert.equal(info.holders, 824501);
  assert.equal(info.holder_top10_pct, 64.7094);
  assert.equal(info.mint_authority, 'no');
});
