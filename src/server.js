#!/usr/bin/env node
// Demo server: static UI + JSON API. No dependencies (node:http only).
// Mode: LIVE if COINGECKO_API_KEY is set; else a timestamped snapshot of
// real CoinGecko responses (data/live-snapshot.json) if present; else MOCK.
// The API key never reaches the browser — all CoinGecko calls stay here.
import { createServer } from 'node:http';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { createClient } from './coingecko-client.js';
import { memoStructured, memoForAddress, scoutNewPools } from './agent.js';
import { isValidSolanaAddress } from './solana.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
if (existsSync(join(root, '.env'))) process.loadEnvFile(join(root, '.env'));

const snapshotPath = join(root, 'data', 'live-snapshot.json');
const snapshot = !process.env.COINGECKO_API_KEY && existsSync(snapshotPath)
  ? JSON.parse(readFileSync(snapshotPath, 'utf8'))
  : null;
const client = createClient({ snapshot });
const indexHtml = readFileSync(join(root, 'public', 'index.html'), 'utf8');
const port = Number(process.env.PORT ?? 3000);

const json = (res, status, body) => {
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'x-content-type-options': 'nosniff',
    'cache-control': 'no-store',
  });
  res.end(JSON.stringify(body));
};

const server = createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  try {
    if (url.pathname === '/' || url.pathname === '/index.html') {
      res.writeHead(200, {
        'content-type': 'text/html; charset=utf-8',
        'x-content-type-options': 'nosniff',
        'content-security-policy': "default-src 'self'; style-src 'unsafe-inline'; script-src 'unsafe-inline'",
      });
      return res.end(indexHtml);
    }
    if (url.pathname === '/api/health') {
      return json(res, 200, {
        ok: true,
        mode: client.mode,
        snapshot_taken_at: snapshot?.taken_at ?? null,
        demo_token: snapshot?.meta?.id ?? 'jupiter-exchange-solana',
      });
    }
    if (url.pathname === '/api/memo') {
      const address = url.searchParams.get('address');
      const id = url.searchParams.get('id') ?? 'jupiter-exchange-solana';
      if (address) {
        if (!isValidSolanaAddress(address)) return json(res, 400, { error: 'Invalid Solana address.' });
        return json(res, 200, await memoForAddress(address, client));
      }
      if (!/^[a-z0-9-]{1,80}$/.test(id)) return json(res, 400, { error: 'Invalid token id.' });
      return json(res, 200, await memoStructured(id, client));
    }
    if (url.pathname === '/api/scout') {
      return json(res, 200, await scoutNewPools({}, client));
    }
    return json(res, 404, { error: 'Not found.' });
  } catch (err) {
    return json(res, 502, { error: String(err.message ?? err) });
  }
});

server.listen(port, () => {
  console.log(`Solana Token Due-Diligence Agent [${client.mode}] at http://localhost:${port}`);
});
