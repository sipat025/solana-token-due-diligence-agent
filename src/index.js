#!/usr/bin/env node
// CLI: node src/index.js [token-id | solana-mint] | --scout
// Loads .env if present. Without COINGECKO_API_KEY: labelled mock data.
import { existsSync } from 'node:fs';
if (existsSync(new URL('../.env', import.meta.url))) process.loadEnvFile(new URL('../.env', import.meta.url));

const { memoFor, memoForAddress, scoutNewPools } = await import('./agent.js');
const { isValidSolanaAddress } = await import('./solana.js');

const arg = process.argv[2] ?? 'jupiter-exchange-solana';

try {
  if (arg === '--scout') {
    const { candidates, source, scanned } = await scoutNewPools();
    console.log(`Scout pool baru Solana [${source.mode}] — ${scanned} pool dipindai, ${candidates.length} lolos ambang likuiditas $50k`);
    for (const p of candidates) {
      console.log(`- ${p.name} @ ${p.dex ?? 'n/a'}: likuiditas $${(p.reserve_in_usd ?? 0).toLocaleString('en-US')}, volume 24j $${(p.volume_24h_usd ?? 0).toLocaleString('en-US')}`);
    }
    console.log(`Sumber: ${source.endpoint} · diambil ${source.fetched_at}`);
  } else if (isValidSolanaAddress(arg)) {
    console.log((await memoForAddress(arg)).memo_markdown);
  } else {
    console.log(await memoFor(arg));
  }
} catch (err) {
  console.error(`Error: ${err.message}`);
  process.exitCode = 1;
}
