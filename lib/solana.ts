/**
 * Solana connection utilities and on-chain ping logic.
 * Uses the Solana Memo Program to write immutable ping records on-chain.
 *
 * Memo Program: MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr
 * Reference: https://docs.solanamobile.com/react-native/first_app_tutorial
 */
import {
  Connection,
  PublicKey,
  TransactionInstruction,
  TransactionMessage,
  VersionedTransaction,
  clusterApiUrl,
  LAMPORTS_PER_SOL,
  GetProgramAccountsFilter,
} from "@solana/web3.js";

// ─── Cluster Config ───────────────────────────────────────────────────────────
// Switch to "mainnet-beta" before final submission
export const SOLANA_CLUSTER = "devnet" as const;

export const connection = new Connection(
  clusterApiUrl(SOLANA_CLUSTER),
  "confirmed"
);

// ─── Program IDs ──────────────────────────────────────────────────────────────
export const MEMO_PROGRAM_ID = new PublicKey(
  "MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr"
);

// $SKR token mint address (Solana Mobile governance token)
// Update with official mint address once published on mainnet
export const SKR_MINT_ADDRESS = "SKRmint1111111111111111111111111111111111111";

// SPL Token program
const TOKEN_PROGRAM_ID = new PublicKey(
  "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA"
);

// ─── Ping Memo Format ─────────────────────────────────────────────────────────
/**
 * Builds the memo string written to Solana for each ping.
 * Format: SAFEPING:v1:{status}:{timestamp}[:{lat},{lng}]
 */
export function buildPingMemoString(
  status: "safe" | "unsafe",
  timestamp: number,
  latitude?: number,
  longitude?: number
): string {
  const base = `SAFEPING:v1:${status}:${timestamp}`;
  if (latitude !== undefined && longitude !== undefined) {
    return `${base}:${latitude.toFixed(6)},${longitude.toFixed(6)}`;
  }
  return base;
}

/**
 * Builds a VersionedTransaction containing a Memo instruction for the ping.
 * The transaction must be signed by the user's wallet via MWA.
 */
export async function buildPingTransaction(
  fromPubkey: PublicKey,
  status: "safe" | "unsafe",
  timestamp: number,
  latitude?: number,
  longitude?: number
): Promise<VersionedTransaction> {
  const memo = buildPingMemoString(status, timestamp, latitude, longitude);

  const memoInstruction = new TransactionInstruction({
    keys: [{ pubkey: fromPubkey, isSigner: true, isWritable: false }],
    programId: MEMO_PROGRAM_ID,
    data: Buffer.from(memo, "utf-8"),
  });

  const { blockhash, lastValidBlockHeight } =
    await connection.getLatestBlockhash();

  const message = new TransactionMessage({
    payerKey: fromPubkey,
    recentBlockhash: blockhash,
    instructions: [memoInstruction],
  }).compileToV0Message();

  return new VersionedTransaction(message);
}

// ─── Explorer Links ───────────────────────────────────────────────────────────
/**
 * Returns the Solana Explorer URL for a transaction signature.
 */
export function getExplorerUrl(signature: string): string {
  const cluster = SOLANA_CLUSTER === "devnet" ? "?cluster=devnet" : "";
  return `https://explorer.solana.com/tx/${signature}${cluster}`;
}

/**
 * Returns a shortened display version of a transaction signature.
 */
export function shortenSignature(sig: string): string {
  if (sig.length <= 12) return sig;
  return sig.slice(0, 6) + "..." + sig.slice(-4);
}

// ─── SKR Token Balance ────────────────────────────────────────────────────────
/**
 * Fetches the user's $SKR token balance.
 * Returns 0 if the wallet has no SKR account or on any error.
 */
export async function getSKRBalance(walletAddress: string): Promise<number> {
  try {
    const ownerPubkey = new PublicKey(walletAddress);
    const mintPubkey = new PublicKey(SKR_MINT_ADDRESS);

    const tokenAccounts = await connection.getTokenAccountsByOwner(
      ownerPubkey,
      { mint: mintPubkey }
    );

    if (tokenAccounts.value.length === 0) return 0;

    const accountInfo = tokenAccounts.value[0].account.data;
    // Token account data: amount is at bytes 64-72 (little-endian u64)
    const dataView = new DataView(
      accountInfo.buffer,
      accountInfo.byteOffset,
      accountInfo.byteLength
    );
    const lo = dataView.getUint32(64, true);
    const hi = dataView.getUint32(68, true);
    const rawAmount = lo + hi * 0x100000000;
    // SKR has 6 decimals (standard SPL)
    return rawAmount / 1_000_000;
  } catch {
    return 0;
  }
}

/**
 * Fetches the SOL balance for a wallet address in SOL units.
 */
export async function getSOLBalance(walletAddress: string): Promise<number> {
  try {
    const pubkey = new PublicKey(walletAddress);
    const lamports = await connection.getBalance(pubkey);
    return lamports / LAMPORTS_PER_SOL;
  } catch {
    return 0;
  }
}
