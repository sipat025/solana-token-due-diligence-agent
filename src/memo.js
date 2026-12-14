// Memo builder: transparent rules, every number carries its source.
// This is due-diligence summarisation, not financial advice.

export const usd = (n) =>
  n == null || !Number.isFinite(Number(n))
    ? 'n/a'
    : `$${Number(n).toLocaleString('en-US', { maximumFractionDigits: Math.abs(n) < 1 ? 6 : 2 })}`;
export const pct = (n) => (n == null || !Number.isFinite(Number(n)) ? 'n/a' : `${Number(n).toFixed(1)}%`);

export function median(xs) {
  const s = xs.filter((x) => x != null && Number.isFinite(Number(x))).map(Number).sort((a, b) => a - b);
  if (!s.length) return null;
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

export const VERDICT_EN = {
  'LAYAK DILIHAT': 'worth a closer look',
  'HATI-HATI': 'be careful',
  'HINDARI DULU': 'avoid for now',
};

export function assess({ market, pools, info }) {
  const flags = [];
  const sorted = [...pools].sort((a, b) => (b.reserve_in_usd ?? -1) - (a.reserve_in_usd ?? -1));
  const topPool = sorted[0] ?? null;
  const liquidity = topPool?.reserve_in_usd ?? 0;
  if (liquidity < 50_000) flags.push(`Likuiditas pool teratas tipis (${usd(liquidity)} < $50k)`);
  if (pools.length <= 1) flags.push('Hanya satu pool — konsentrasi likuiditas');
  if ((info?.holders ?? 0) < 1_000) flags.push(`Holder sedikit (${info?.holders ?? 'n/a'})`);
  // SPL security fields verified live 12 Dec 2026 (token info endpoint).
  if (info?.mint_authority === 'yes') flags.push('Mint authority masih aktif — suplai bisa ditambah');
  if (info?.freeze_authority === 'yes') flags.push('Freeze authority masih aktif — saldo bisa dibekukan');
  if (info?.is_honeypot === 'yes') flags.push('Terdeteksi honeypot');
  if ((info?.holder_top10_pct ?? 0) > 50) {
    flags.push(`Konsentrasi holder tinggi: top-10 memegang ${pct(info.holder_top10_pct)} suplai`);
  }
  if (market && market.market_cap > 0 && market.total_volume / market.market_cap < 0.01) {
    flags.push('Volume 24j < 1% market cap — pasar sepi');
  }
  if ((market?.price_change_percentage_7d_in_currency ?? 0) < -30) flags.push('Harga turun >30% dalam 7 hari');
  const dates = pools.map((p) => p.pool_created_at).filter(Boolean).sort();
  const oldest = dates[0];
  if (oldest && Date.now() - Date.parse(oldest) < 7 * 864e5) flags.push('Pool tertua < 7 hari — token sangat baru');

  const verdict = flags.length === 0 ? 'LAYAK DILIHAT' : flags.length <= 2 ? 'HATI-HATI' : 'HINDARI DULU';
  return { verdict, verdict_en: VERDICT_EN[verdict], flags, topPool };
}

export function buildMemo({ meta, market, pools, info, peers, sources, poolCount }) {
  const { verdict, verdict_en, flags, topPool } = assess({
    market: market.data, pools: pools.data, info: info.data,
  });
  // Peers exclude the token itself so the median is a real comparison.
  const peerRows = peers.data.filter((p) => p.id !== meta.id);
  const peerMedianMcap = median(peerRows.map((p) => p.market_cap));
  const lines = [
    `# Memo Due-Diligence — ${meta.name} (${meta.symbol.toUpperCase()})`,
    `Verdict: **${verdict}** (${verdict_en}) · Mode data: ${sources[0].mode} · Solana mint: \`${meta.address}\``,
    '',
    '## Angka kunci (tertaut sumber)',
    `- Harga: ${usd(market.data?.current_price)} (24j ${pct(market.data?.price_change_percentage_24h)}, 7j ${pct(market.data?.price_change_percentage_7d_in_currency)}) — ${market.source.endpoint}`,
    `- Market cap: ${usd(market.data?.market_cap)} · Volume 24j: ${usd(market.data?.total_volume)} — ${market.source.endpoint}`,
    `- Likuiditas pool teratas: ${usd(topPool?.reserve_in_usd)} (${topPool?.name ?? 'n/a'} @ ${topPool?.dex ?? 'n/a'}) dari ${poolCount ?? pools.data.length} pool — ${pools.source.endpoint}`,
    `- Holder: ${info.data?.holders?.toLocaleString('en-US') ?? 'n/a'}${info.data?.holder_top10_pct != null ? ` (top-10 ${pct(info.data.holder_top10_pct)})` : ''} — ${info.source.endpoint}`,
    ...(info.data?.mint_authority != null
      ? [`- Keamanan: mint authority ${info.data.mint_authority}, freeze authority ${info.data.freeze_authority ?? 'n/a'}, honeypot ${info.data.is_honeypot ?? 'n/a'} — ${info.source.endpoint}`]
      : []),
    `- Pembanding kategori (${meta.category}): median mcap peer ${usd(peerMedianMcap)} dari ${peerRows.length} peer — ${peers.source.endpoint}`,
    '',
    '## Flag risiko',
    ...(flags.length ? flags.map((f) => `- ⚠️ ${f}`) : ['- Tidak ada flag dari aturan saat ini.']),
    '',
    '## Sumber',
    ...sources.map((s) => `- [${s.mode}] ${s.endpoint} · diambil ${s.fetched_at}`),
    '',
    '_Data pasar oleh CoinGecko. Memo ini ringkasan due-diligence, bukan saran finansial._',
  ];
  return lines.join('\n');
}
