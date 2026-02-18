/**
 * Polyfill entry point for Expo SDK 49+ with Expo Router.
 * Required by Solana Mobile docs for @solana/web3.js + MWA compatibility.
 * See: https://docs.solanamobile.com/react-native/expo
 */
import { getRandomValues as expoCryptoGetRandomValues } from "expo-crypto";
import { Buffer } from "buffer";

// Polyfill Buffer globally (required by @solana/web3.js)
global.Buffer = Buffer;

// Polyfill crypto.getRandomValues using expo-crypto
class Crypto {
  getRandomValues = expoCryptoGetRandomValues;
}

const webCrypto = typeof crypto !== "undefined" ? crypto : new Crypto();

(() => {
  if (typeof crypto === "undefined") {
    Object.defineProperty(window, "crypto", {
      configurable: true,
      enumerable: true,
      get: () => webCrypto,
    });
  }
})();

// Load Expo Router entry after polyfills are set up
import "expo-router/entry";
