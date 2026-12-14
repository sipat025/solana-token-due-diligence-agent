// Solana address validation (SPL token mint addresses).
// A Solana public key is 32 bytes encoded in base58, which renders as
// 32–44 characters from the base58 alphabet (no 0, O, I, or l).
// This is a shape check only: it does not prove the account exists or
// that it is a mint — CoinGecko's contract endpoint confirms identity.
const BASE58 = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

export function isValidSolanaAddress(address) {
  return typeof address === 'string' && BASE58.test(address.trim());
}

// Why mint/freeze authority matter for an SPL token, in plain words.
// Shown in the UI/README next to the security flags.
export const AUTHORITY_NOTES = {
  mint: 'Mint authority still active means the issuer can create more supply.',
  freeze: 'Freeze authority still active means the issuer can freeze holder balances.',
};
