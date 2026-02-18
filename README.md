# SafePing — Private Safety Check-ins on Solana

> **MONOLITH Hackathon Submission** · Deadline March 9, 2026
> Built for the [Solana Mobile MONOLITH Hackathon](https://solanamobile.radiant.nexus/)

---

## What It Is

SafePing is a mobile-native safety beacon app. Users send a one-tap daily "I'm safe" ping to their family and friends. Every ping is **cryptographically signed on the Solana blockchain** via Mobile Wallet Adapter — creating an immutable, publicly verifiable proof-of-safety record tied to the user's wallet identity.

When someone stops checking in, their safety circle knows. No servers, no accounts, no email — your wallet is your identity.

---

## Judging Criteria Alignment

| Criterion | Implementation |
|---|---|
| **Creative Solana Usage** | Each ping = a Memo Program transaction on Solana. Safety becomes an on-chain ledger. |
| **Vision & Clarity** | Simple PMF: "Prove you're safe, on-chain." Streak counter creates daily habit. |
| **Stickiness / PMF** | Daily check-in ritual, streak tracking, missed-ping alerts to contacts |
| **UX** | Native dark theme, haptics, swipe-to-alert gesture, one-tap ping |
| **Innovation** | Privacy-first (wallet = identity), on-chain proof of safety, MWA native |
| **Presentation** | Tap ping → Phantom opens → user signs → Explorer confirms → "✓ On-chain" badge |

---

## Core Features

- **One-tap Safety Ping** — Signed on Solana via Mobile Wallet Adapter
- **NOT SAFE Alert** — Swipe-left gesture sends emergency alert with GPS coordinates
- **On-chain Verification** — Every signed ping shows a Solana Explorer link
- **Safety Circle** — Add contacts by Solana wallet address with custom nicknames
- **Streak Tracking** — Build and maintain consecutive daily ping streaks
- **$SKR Balance** — Displays SKR token balance; earn SKR for streaks (coming with mainnet)
- **Onboarding** — First-run guided setup with name input and wallet connect prompt
- **Privacy by Design** — No backend, no account, wallet = identity

---

## Tech Stack

| Layer | Technology |
|---|---|
| Framework | React Native + Expo SDK 54 |
| Routing | Expo Router v6 (file-based) |
| Wallet | Mobile Wallet Adapter (`@solana-mobile/mobile-wallet-adapter-protocol-web3js`) |
| On-chain | Solana Memo Program · `@solana/web3.js` |
| Storage | AsyncStorage (local, no server) |
| Build | Expo Application Services (EAS) |
| Notifications | `expo-notifications` |
| Location | `expo-location` |

---

## On-Chain Architecture

Each safety ping creates a **Memo Program transaction** on Solana. The memo string format is:

```
SAFEPING:v1:safe:1708267200000
SAFEPING:v1:unsafe:1708267200000:37.7749,-122.4194
```

This is:
- **Immutable** — written to Solana's permanent ledger
- **Signed** — only the wallet owner can create it (cryptographic proof)
- **Verifiable** — anyone can check [explorer.solana.com](https://explorer.solana.com) with the TX signature
- **Cheap** — ~0.000005 SOL per ping

The user's wallet address serves as their permanent identity — no registration required.

---

## Mobile Wallet Adapter Flow

```
User taps PING
    ↓
App builds VersionedTransaction (Memo instruction)
    ↓
transact() → opens installed wallet (Phantom/Solflare/Backpack)
    ↓
wallet.reauthorize(authToken)  ← silent if token valid
    ↓
wallet.signAndSendTransactions([tx])
    ↓
Returns base58 signature
    ↓
App stores signature → shows "✓ On-chain" badge + Explorer link
```

On non-Android platforms (iOS, web), pings store locally without on-chain signing — graceful degradation.

---

## Project Structure

```
safe-ping/
├── index.js                    # Polyfill entry (Solana Mobile Expo docs requirement)
├── eas.json                    # EAS Build profiles
├── app.json                    # Expo config (minSdk 26, permissions)
├── app/
│   ├── _layout.tsx             # Root layout + onboarding gate
│   └── (tabs)/
│       ├── index.tsx           # Home — ping button, signing overlay, tx toast
│       ├── contacts.tsx        # Safety circle — wallet address contacts
│       ├── stats.tsx           # Streak & ping history stats
│       └── settings.tsx        # Wallet connect, SKR balance, config
├── components/
│   ├── WalletConnectSheet.tsx  # MWA connect + manual address fallback
│   ├── PingHistoryItem.tsx     # Ping card with ✓ On-chain badge + Explorer link
│   ├── LocationViewer.tsx      # GPS coordinates modal + Open in Maps
│   ├── OnboardingScreen.tsx    # First-run guided setup
│   └── Tooltip.tsx             # One-time feature guide popups
├── lib/
│   ├── solana.ts               # Connection, Memo Program, buildPingTransaction()
│   ├── mwa.ts                  # transact(), connectWithMWA(), signAndSendPingOnChain()
│   ├── safeping-context.tsx    # Global state — MWA connect + on-chain ping flow
│   └── storage.ts              # AsyncStorage CRUD + PingRecord with txSignature
└── dapp-store/
    ├── config.yaml             # Solana dApp Store publishing metadata
    └── assets/                 # Icons, screenshots, banner (see requirements below)
```

---

## Build & Run

### Prerequisites
- Node.js 18+
- Expo CLI: `npm install -g expo-cli eas-cli`
- Android Studio + JDK 17 (for local builds)
- Phantom, Solflare, or Backpack wallet installed on your Android device

### Install Dependencies
```bash
npm install
```

### Development Build (Custom Dev Client — required for MWA)
```bash
# Build the dev client APK and install on device
npx eas build --profile development --platform android

# Then start the dev server
npx expo start --dev-client
```

> **Important:** Expo Go does NOT support MWA. You must use a custom dev build.

### Production APK (dApp Store)
```bash
npx eas build --profile dapp-store --platform android
```

### Run on Simulator (no MWA — uses manual address fallback)
```bash
npx expo start
```

---

## dApp Store Submission

### 1. Required Assets
Place in `dapp-store/assets/`:

| File | Size | Required |
|---|---|---|
| `icon-512.png` | 512×512px | ✅ |
| `banner-1200x600.png` | 1200×600px | ✅ |
| `feature-1200x1200.png` | 1200×1200px | ✅ (Editor's Choice) |
| `screenshots/01-*.png` through `05-*.png` | 1080×1920px | ✅ (min 4) |

### 2. Install Publishing CLI
```bash
npm install --save-dev @solana-mobile/dapp-store-cli
```

### 3. Publish Steps
```bash
# Validate config
npx dapp-store validate -k /path/to/keypair.json

# Create publisher NFT (one-time)
npx dapp-store create publisher -k /path/to/keypair.json -u https://api.mainnet-beta.solana.com

# Create app NFT (one-time)
npx dapp-store create app -k /path/to/keypair.json -u https://api.mainnet-beta.solana.com

# Create release NFT (each version)
npx dapp-store create release -k /path/to/keypair.json -u https://api.mainnet-beta.solana.com

# Submit for review
npx dapp-store publish submit \
  -k /path/to/keypair.json \
  -u https://api.mainnet-beta.solana.com \
  --requestor-is-authorized \
  --complies-with-solana-dapp-store-policies
```

---

## $SKR Integration

SafePing displays the user's $SKR token balance in the Settings → Wallet card. The balance is fetched live from Solana via `getTokenAccountsByOwner`.

**Planned mainnet integration:**
- Daily ping streak milestone → trigger SKR micropayment to user wallet
- Safety circle members can stake SKR to "vouch" for a contact
- Missed check-in penalty → guardian system powered by SKR governance

---

## Demo Video Script (2 min)

```
[0:00–0:15] HOOK
  "What if your family could prove you're safe — on the blockchain — with one tap?"

[0:15–0:35] PROBLEM
  Show news headline about wellness checks. Cut to: "Existing apps require accounts,
  servers, and trust. SafePing requires nothing but your Solana wallet."

[0:35–1:00] DEMO — CONNECT & PING
  Open app → onboarding → "Connect with Wallet App" → Phantom opens → authorize →
  wallet address shown. Tap the green PING button → Phantom opens → user approves
  transaction → "✓ On-chain" badge appears in history.

[1:00–1:15] DEMO — VERIFY
  Tap the transaction badge → Solana Explorer opens → show the Memo: "SAFEPING:v1:safe:..."
  "That ping is now permanent, public, and cryptographically proven."

[1:15–1:35] DEMO — EMERGENCY ALERT
  Swipe left → red "NOT SAFE" panel appears → tap ALERT → "Alert sent with GPS location."
  "Your contacts are notified and your GPS coordinates are signed on-chain."

[1:35–1:50] VISION
  "SafePing turns Solana into a global safety network. Your streak is your reputation.
  Earn $SKR for staying consistent. Your circle earns trust on-chain."

[1:50–2:00] CLOSE
  "SafePing. Private. Proven. On Solana."
  Show GitHub URL + dApp Store submission.
```

---

## Pitch Deck Outline

1. **The Problem** — 43M Americans live alone. Wellness checks rely on phone calls and trust.
2. **The Solution** — One-tap daily proof-of-safety, signed on Solana. Wallet = identity.
3. **How It Works** — MWA → Memo Program → immutable TX → Explorer verification.
4. **Why Solana Mobile** — MWA makes this seamless on Android. No other chain has this UX.
5. **Traction Potential** — 500M+ people have elderly relatives. Every family is a user.
6. **$SKR Integration** — Daily pings earn SKR. Circle members stake SKR to vouch.
7. **Go-to-Market** — dApp Store → Seeker device pre-installs → family plan bundles.
8. **Team & Ask** — [Your team] · Seeking: feedback, featured placement, SKR integration support.

---

## Environment Variables

```bash
# Optional — for production server deployment
EXPO_PUBLIC_DOMAIN=safeping.app

# Switch cluster before mainnet submission
# Edit lib/solana.ts: SOLANA_CLUSTER = "mainnet-beta"
```

---

## License

MIT — see [LICENSE](LICENSE)

---

*Built for the [MONOLITH Hackathon](https://solanamobile.radiant.nexus/) · Powered by Solana Mobile Stack*
