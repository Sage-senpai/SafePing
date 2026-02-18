/**
 * Mobile Wallet Adapter (MWA) utility layer for SafePing.
 * Android-only: MWA is a native Android protocol.
 *
 * API reference: @solana-mobile/mobile-wallet-adapter-protocol-web3js
 * Docs: https://docs.solanamobile.com/react-native/using_mobile_wallet_adapter
 */
import { Platform } from "react-native";
import { PublicKey } from "@solana/web3.js";
import {
  transact,
  Web3MobileWallet,
} from "@solana-mobile/mobile-wallet-adapter-protocol-web3js";
import type { VersionedTransaction } from "@solana/web3.js";

// ─── App Identity ─────────────────────────────────────────────────────────────
// Shown to the user inside the wallet app during authorization
export const APP_IDENTITY = {
  name: "SafePing",
  uri: "https://safeping.app",
  icon: "assets/images/icon.png", // relative to uri
};

// ─── Platform Guard ───────────────────────────────────────────────────────────
/**
 * MWA is only supported on Android devices.
 * iOS and web must use manual address input as a fallback.
 */
export function isMWASupported(): boolean {
  return Platform.OS === "android";
}

// ─── MWA Error Types ──────────────────────────────────────────────────────────
export class MWAUserCancelledError extends Error {
  constructor() {
    super("User cancelled the wallet request.");
    this.name = "MWAUserCancelledError";
  }
}

export class MWAConnectionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "MWAConnectionError";
  }
}

// ─── Connect with MWA ────────────────────────────────────────────────────────
/**
 * Opens the user's installed MWA wallet (Phantom, Solflare, Backpack, etc.)
 * and requests authorization. Returns the wallet address and an auth token
 * for silent re-authorization on subsequent requests.
 *
 * Throws MWAUserCancelledError if the user dismisses the wallet prompt.
 * Throws MWAConnectionError if no MWA wallet is installed.
 */
export async function connectWithMWA(): Promise<{
  address: string;
  authToken: string;
}> {
  if (!isMWASupported()) {
    throw new MWAConnectionError(
      "Mobile Wallet Adapter is only available on Android."
    );
  }

  try {
    return await transact(async (wallet: Web3MobileWallet) => {
      const authResult = await wallet.authorize({
        identity: APP_IDENTITY,
        cluster: "solana:devnet",
      });

      const address = authResult.accounts[0].address;
      // address from MWA is a Uint8Array encoded in base64; decode to base58
      const pubkey = new PublicKey(
        Buffer.from(address as unknown as string, "base64")
      );

      return {
        address: pubkey.toBase58(),
        authToken: authResult.auth_token,
      };
    });
  } catch (e: any) {
    // Error code 4001 = user rejected / dismissed
    if (e?.code === 4001 || e?.message?.includes("User rejected")) {
      throw new MWAUserCancelledError();
    }
    throw new MWAConnectionError(
      e?.message ?? "Failed to connect to wallet. Make sure Phantom, Solflare, or Backpack is installed."
    );
  }
}

// ─── Sign and Send On-Chain Ping ─────────────────────────────────────────────
/**
 * Opens the wallet for signing, reauthorizes silently using the stored
 * auth token, then signs and sends the ping transaction.
 *
 * Returns the base58 transaction signature on success.
 */
export async function signAndSendPingOnChain(
  authToken: string,
  transaction: VersionedTransaction
): Promise<string> {
  if (!isMWASupported()) {
    throw new MWAConnectionError(
      "Mobile Wallet Adapter is only available on Android."
    );
  }

  return await transact(async (wallet: Web3MobileWallet) => {
    // Silent reauthorization — no user prompt if the auth token is valid
    const reAuthResult = await wallet.reauthorize({
      identity: APP_IDENTITY,
      auth_token: authToken,
    });

    // If reauth failed, fall back to full authorize
    if (!reAuthResult?.auth_token) {
      await wallet.authorize({
        identity: APP_IDENTITY,
        cluster: "solana:devnet",
      });
    }

    const signatures = await wallet.signAndSendTransactions({
      transactions: [transaction],
    });

    // signatures are base64-encoded; convert to base58 for explorer links
    const sigBytes = Buffer.from(signatures[0] as unknown as string, "base64");
    return bs58Encode(sigBytes);
  });
}

// ─── Minimal base58 encoder (for signature display) ──────────────────────────
const BASE58_ALPHABET =
  "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";

function bs58Encode(bytes: Uint8Array): string {
  // Count leading zeros
  let leadingZeros = 0;
  for (const byte of bytes) {
    if (byte === 0) leadingZeros++;
    else break;
  }

  const digits = [0];
  for (const byte of bytes) {
    let carry = byte;
    for (let j = 0; j < digits.length; j++) {
      carry += digits[j] << 8;
      digits[j] = carry % 58;
      carry = Math.floor(carry / 58);
    }
    while (carry > 0) {
      digits.push(carry % 58);
      carry = Math.floor(carry / 58);
    }
  }

  return (
    "1".repeat(leadingZeros) +
    digits
      .reverse()
      .map((d) => BASE58_ALPHABET[d])
      .join("")
  );
}
