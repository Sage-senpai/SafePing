import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useMemo,
  useCallback,
  ReactNode,
} from "react";
import { Platform } from "react-native";
import * as Location from "expo-location";
import * as Storage from "./storage";
import {
  sendPingReceivedNotification,
  requestNotificationPermission,
} from "./notifications";
import {
  isMWASupported,
  connectWithMWA,
  signAndSendPingOnChain,
  MWAUserCancelledError,
} from "./mwa";
import { buildPingTransaction } from "./solana";
import { PublicKey } from "@solana/web3.js";

interface SafePingContextValue {
  contacts: Storage.Contact[];
  pings: Storage.PingRecord[];
  settings: Storage.UserSettings;
  wallet: Storage.WalletInfo | null;
  isLoading: boolean;
  /** True while an MWA signing session is open */
  isSigningTx: boolean;
  /** Signature of the most recently confirmed on-chain ping */
  lastTxSignature: string | null;
  sendPing: (status?: "safe" | "unsafe") => Promise<Storage.PingRecord>;
  addContact: (
    name: string,
    walletAddress?: string,
    source?: "manual" | "wallet" | "phone"
  ) => Promise<Storage.Contact>;
  removeContact: (id: string) => Promise<void>;
  updateContact: (
    id: string,
    updates: Partial<Pick<Storage.Contact, "name" | "walletAddress">>
  ) => Promise<Storage.Contact | null>;
  updateSettings: (s: Partial<Storage.UserSettings>) => Promise<void>;
  /** Manual address connect (all platforms) */
  connectWallet: (
    address: string,
    provider: "phantom" | "solflare" | "backpack"
  ) => Promise<void>;
  /** MWA connect (Android only) — opens the wallet app */
  connectWalletMWA: () => Promise<void>;
  disconnectWallet: () => Promise<void>;
  refreshData: () => Promise<void>;
  todayPinged: boolean;
}

const SafePingContext = createContext<SafePingContextValue | null>(null);

export function SafePingProvider({ children }: { children: ReactNode }) {
  const [contacts, setContacts] = useState<Storage.Contact[]>([]);
  const [pings, setPings] = useState<Storage.PingRecord[]>([]);
  const [wallet, setWallet] = useState<Storage.WalletInfo | null>(null);
  const [settings, setSettings] = useState<Storage.UserSettings>({
    checkInWindowStart: 19,
    checkInWindowEnd: 21,
    gpsEnabled: false,
    userName: "User",
    streakCount: 0,
    longestStreak: 0,
    totalPings: 0,
    lastPingTimestamp: null,
    hasCompletedOnboarding: false,
    notificationsEnabled: true,
  });
  const [isLoading, setIsLoading] = useState(true);
  const [isSigningTx, setIsSigningTx] = useState(false);
  const [lastTxSignature, setLastTxSignature] = useState<string | null>(null);

  const refreshData = useCallback(async () => {
    const [c, p, s, w] = await Promise.all([
      Storage.getContacts(),
      Storage.getPings(),
      Storage.getSettings(),
      Storage.getWallet(),
    ]);
    setContacts(c);
    setPings(p);
    setSettings(s);
    setWallet(w);
  }, []);

  useEffect(() => {
    refreshData().finally(() => setIsLoading(false));
  }, [refreshData]);

  const sendPing = useCallback(
    async (status: "safe" | "unsafe" = "safe") => {
      let latitude: number | undefined;
      let longitude: number | undefined;

      // Gather GPS if enabled or if this is an unsafe alert
      if (status === "unsafe" || settings.gpsEnabled) {
        try {
          if (Platform.OS !== "web") {
            const { status: locStatus } =
              await Location.requestForegroundPermissionsAsync();
            if (locStatus === "granted") {
              const loc = await Location.getCurrentPositionAsync({
                accuracy:
                  status === "unsafe"
                    ? Location.Accuracy.High
                    : Location.Accuracy.Low,
              });
              latitude = loc.coords.latitude;
              longitude = loc.coords.longitude;
            }
          }
        } catch {}
      }

      // Store ping locally first (instant feedback)
      const ping = await Storage.addPing(status, latitude, longitude);
      await refreshData();

      if (settings.notificationsEnabled && contacts.length > 0) {
        sendPingReceivedNotification(settings.userName, status === "safe");
      }

      // Attempt on-chain signing if Android + wallet has MWA auth token
      const currentWallet = await Storage.getWallet();
      if (
        isMWASupported() &&
        currentWallet?.authToken &&
        currentWallet?.address
      ) {
        try {
          setIsSigningTx(true);
          const fromPubkey = new PublicKey(currentWallet.address);
          const tx = await buildPingTransaction(
            fromPubkey,
            status,
            ping.timestamp,
            latitude,
            longitude
          );
          const signature = await signAndSendPingOnChain(
            currentWallet.authToken,
            tx
          );
          // Patch the stored ping with the confirmed signature
          await Storage.updatePingSignature(ping.id, signature);
          setLastTxSignature(signature);
          await refreshData();
        } catch (e) {
          // MWA signing failures don't block the local ping — graceful degrade
          if (!(e instanceof MWAUserCancelledError)) {
            console.warn("[SafePing] On-chain signing failed:", e);
          }
        } finally {
          setIsSigningTx(false);
        }
      }

      return ping;
    },
    [
      refreshData,
      settings.gpsEnabled,
      settings.notificationsEnabled,
      settings.userName,
      contacts.length,
    ]
  );

  const addContact = useCallback(
    async (
      name: string,
      walletAddress?: string,
      source: "manual" | "wallet" | "phone" = "manual"
    ) => {
      const contact = await Storage.addContact(name, walletAddress, source);
      await refreshData();
      return contact;
    },
    [refreshData]
  );

  const removeContact = useCallback(
    async (id: string) => {
      await Storage.removeContact(id);
      await refreshData();
    },
    [refreshData]
  );

  const updateContact = useCallback(
    async (
      id: string,
      updates: Partial<Pick<Storage.Contact, "name" | "walletAddress">>
    ) => {
      const contact = await Storage.updateContact(id, updates);
      await refreshData();
      return contact;
    },
    [refreshData]
  );

  const updateSettings = useCallback(
    async (partial: Partial<Storage.UserSettings>) => {
      const current = await Storage.getSettings();
      const updated = { ...current, ...partial };
      await Storage.saveSettings(updated);
      setSettings(updated);
    },
    []
  );

  /** Manual address connect — all platforms */
  const connectWallet = useCallback(
    async (
      address: string,
      provider: "phantom" | "solflare" | "backpack"
    ) => {
      const walletInfo: Storage.WalletInfo = {
        address,
        provider,
        connectedAt: Date.now(),
        // No authToken — this is a manual connection
      };
      await Storage.saveWallet(walletInfo);
      setWallet(walletInfo);
    },
    []
  );

  /**
   * MWA connect — Android only.
   * Opens the installed wallet app, requests authorization, and stores
   * the auth token for silent re-authorization during future pings.
   */
  const connectWalletMWA = useCallback(async () => {
    const { address, authToken } = await connectWithMWA();
    const walletInfo: Storage.WalletInfo = {
      address,
      provider: "phantom", // MWA is wallet-agnostic; "phantom" is the default label
      connectedAt: Date.now(),
      authToken,
    };
    await Storage.saveWallet(walletInfo);
    setWallet(walletInfo);
  }, []);

  const disconnectWallet = useCallback(async () => {
    await Storage.saveWallet(null);
    setWallet(null);
    setLastTxSignature(null);
  }, []);

  const todayPinged = useMemo(() => {
    if (!settings.lastPingTimestamp) return false;
    const lastDate = new Date(settings.lastPingTimestamp).toDateString();
    return lastDate === new Date().toDateString();
  }, [settings.lastPingTimestamp]);

  const value = useMemo(
    () => ({
      contacts,
      pings,
      settings,
      wallet,
      isLoading,
      isSigningTx,
      lastTxSignature,
      sendPing,
      addContact,
      removeContact,
      updateContact,
      updateSettings,
      connectWallet,
      connectWalletMWA,
      disconnectWallet,
      refreshData,
      todayPinged,
    }),
    [
      contacts,
      pings,
      settings,
      wallet,
      isLoading,
      isSigningTx,
      lastTxSignature,
      sendPing,
      addContact,
      removeContact,
      updateContact,
      updateSettings,
      connectWallet,
      connectWalletMWA,
      disconnectWallet,
      refreshData,
      todayPinged,
    ]
  );

  return (
    <SafePingContext.Provider value={value}>
      {children}
    </SafePingContext.Provider>
  );
}

export function useSafePing() {
  const ctx = useContext(SafePingContext);
  if (!ctx) throw new Error("useSafePing must be used within SafePingProvider");
  return ctx;
}
