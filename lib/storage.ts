import AsyncStorage from "@react-native-async-storage/async-storage";

export interface Contact {
  id: string;
  name: string;
  initials: string;
  color: string;
  walletAddress?: string;
  source: "manual" | "wallet" | "phone";
}

export interface PingRecord {
  id: string;
  timestamp: number;
  status: "safe" | "missed" | "unsafe";
  latitude?: number;
  longitude?: number;
  /** Solana transaction signature if this ping was signed on-chain via MWA */
  txSignature?: string;
}

export interface WalletInfo {
  address: string;
  provider: "phantom" | "solflare" | "backpack";
  connectedAt: number;
  /** MWA auth token for silent re-authorization on Android */
  authToken?: string;
}

export interface UserSettings {
  checkInWindowStart: number;
  checkInWindowEnd: number;
  gpsEnabled: boolean;
  userName: string;
  streakCount: number;
  longestStreak: number;
  totalPings: number;
  lastPingTimestamp: number | null;
  hasCompletedOnboarding: boolean;
  notificationsEnabled: boolean;
}

const KEYS = {
  CONTACTS: "safeping_contacts",
  PINGS: "safeping_pings",
  SETTINGS: "safeping_settings",
  WALLET: "safeping_wallet",
};

const DEFAULT_SETTINGS: UserSettings = {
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
};

const CONTACT_COLORS = [
  "#00FF66", "#E6FF00", "#00CCFF", "#FF6B9D", "#FF9500",
  "#AF52DE", "#5AC8FA", "#FFD60A", "#30D158", "#FF453A",
];

export async function getContacts(): Promise<Contact[]> {
  const data = await AsyncStorage.getItem(KEYS.CONTACTS);
  return data ? JSON.parse(data) : [];
}

export async function saveContacts(contacts: Contact[]): Promise<void> {
  await AsyncStorage.setItem(KEYS.CONTACTS, JSON.stringify(contacts));
}

export async function addContact(
  name: string,
  walletAddress?: string,
  source: "manual" | "wallet" | "phone" = "manual"
): Promise<Contact> {
  const contacts = await getContacts();
  const id = Date.now().toString() + Math.random().toString(36).substr(2, 9);
  const words = name.trim().split(" ");
  const initials = words.length >= 2
    ? (words[0][0] + words[words.length - 1][0]).toUpperCase()
    : name.substring(0, 2).toUpperCase();
  const color = CONTACT_COLORS[contacts.length % CONTACT_COLORS.length];
  const contact: Contact = {
    id,
    name: name.trim(),
    initials,
    color,
    walletAddress: walletAddress?.trim(),
    source,
  };
  contacts.push(contact);
  await saveContacts(contacts);
  return contact;
}

export async function removeContact(id: string): Promise<void> {
  const contacts = await getContacts();
  await saveContacts(contacts.filter(c => c.id !== id));
}

export async function updateContact(id: string, updates: Partial<Pick<Contact, "name" | "walletAddress">>): Promise<Contact | null> {
  const contacts = await getContacts();
  const idx = contacts.findIndex(c => c.id === id);
  if (idx === -1) return null;

  if (updates.name) {
    const trimmed = updates.name.trim();
    contacts[idx].name = trimmed;
    const words = trimmed.split(" ");
    contacts[idx].initials = words.length >= 2
      ? (words[0][0] + words[words.length - 1][0]).toUpperCase()
      : trimmed.substring(0, 2).toUpperCase();
  }
  if (updates.walletAddress !== undefined) {
    contacts[idx].walletAddress = updates.walletAddress?.trim();
  }

  await saveContacts(contacts);
  return contacts[idx];
}

const BASE58_CHARS = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";

export function isValidSolanaAddress(address: string): boolean {
  if (address.length < 32 || address.length > 44) return false;
  for (const char of address) {
    if (!BASE58_CHARS.includes(char)) return false;
  }
  return true;
}

export async function getPings(): Promise<PingRecord[]> {
  const data = await AsyncStorage.getItem(KEYS.PINGS);
  return data ? JSON.parse(data) : [];
}

export async function savePings(pings: PingRecord[]): Promise<void> {
  await AsyncStorage.setItem(KEYS.PINGS, JSON.stringify(pings));
}

export async function addPing(
  pingStatus: "safe" | "unsafe" = "safe",
  latitude?: number,
  longitude?: number,
  txSignature?: string
): Promise<PingRecord> {
  const pings = await getPings();
  const settings = await getSettings();
  const id = Date.now().toString() + Math.random().toString(36).substr(2, 9);
  const ping: PingRecord = {
    id,
    timestamp: Date.now(),
    status: pingStatus,
    latitude,
    longitude,
    txSignature,
  };
  pings.unshift(ping);
  await savePings(pings);

  const now = new Date();
  const lastPing = settings.lastPingTimestamp ? new Date(settings.lastPingTimestamp) : null;
  const isConsecutiveDay = lastPing
    ? (now.getTime() - lastPing.getTime()) < 48 * 60 * 60 * 1000
      && now.toDateString() !== lastPing.toDateString()
    : false;
  const isSameDay = lastPing ? now.toDateString() === lastPing.toDateString() : false;

  let newStreak = settings.streakCount;
  if (!isSameDay) {
    newStreak = isConsecutiveDay ? settings.streakCount + 1 : 1;
  }

  await saveSettings({
    ...settings,
    streakCount: newStreak,
    longestStreak: Math.max(settings.longestStreak, newStreak),
    totalPings: settings.totalPings + 1,
    lastPingTimestamp: Date.now(),
  });

  return ping;
}

/**
 * Updates the txSignature on an existing ping record after on-chain confirmation.
 * Called after MWA signing succeeds, so the local record reflects the chain state.
 */
export async function updatePingSignature(
  pingId: string,
  txSignature: string
): Promise<void> {
  const pings = await getPings();
  const idx = pings.findIndex((p) => p.id === pingId);
  if (idx !== -1) {
    pings[idx].txSignature = txSignature;
    await savePings(pings);
  }
}

export async function getSettings(): Promise<UserSettings> {
  const data = await AsyncStorage.getItem(KEYS.SETTINGS);
  return data ? { ...DEFAULT_SETTINGS, ...JSON.parse(data) } : { ...DEFAULT_SETTINGS };
}

export async function saveSettings(settings: UserSettings): Promise<void> {
  await AsyncStorage.setItem(KEYS.SETTINGS, JSON.stringify(settings));
}

export async function getWallet(): Promise<WalletInfo | null> {
  const data = await AsyncStorage.getItem(KEYS.WALLET);
  return data ? JSON.parse(data) : null;
}

export async function saveWallet(wallet: WalletInfo | null): Promise<void> {
  if (wallet) {
    await AsyncStorage.setItem(KEYS.WALLET, JSON.stringify(wallet));
  } else {
    await AsyncStorage.removeItem(KEYS.WALLET);
  }
}

export function shortenAddress(address: string): string {
  if (address.length <= 10) return address;
  return address.slice(0, 6) + "..." + address.slice(-4);
}

export function formatTimestamp(ts: number): string {
  const date = new Date(ts);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);

  const timeStr = date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });

  if (diffMins < 1) return "Just now";
  if (diffMins < 60) return `${diffMins}m ago`;

  const isToday = date.toDateString() === now.toDateString();
  if (isToday) return timeStr;

  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  if (date.toDateString() === yesterday.toDateString()) {
    return `Yesterday ${timeStr}`;
  }

  return date.toLocaleDateString([], { month: "short", day: "numeric" }) + ` ${timeStr}`;
}

export function formatFullTimestamp(ts: number): string {
  const date = new Date(ts);
  return date.toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" }) +
    " at " + date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

export function formatElapsedTime(ms: number): string {
  const totalSeconds = Math.floor(ms / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  if (hours > 0) {
    return `${hours}h ${String(minutes).padStart(2, "0")}m ${String(seconds).padStart(2, "0")}s`;
  }
  return `${String(minutes).padStart(2, "0")}m ${String(seconds).padStart(2, "0")}s`;
}

export function getPingsByDay(pings: PingRecord[]): Record<string, number> {
  const days: Record<string, number> = {};
  pings.forEach(p => {
    const key = new Date(p.timestamp).toISOString().split("T")[0];
    days[key] = (days[key] || 0) + 1;
  });
  return days;
}

export function getWeeklyPings(pings: PingRecord[]): number[] {
  const now = new Date();
  const result: number[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(d.getDate() - i);
    const key = d.toISOString().split("T")[0];
    const dayPings = pings.filter(p => {
      const pd = new Date(p.timestamp).toISOString().split("T")[0];
      return pd === key;
    });
    result.push(dayPings.length);
  }
  return result;
}

export function getMonthlyPings(pings: PingRecord[]): number[] {
  const now = new Date();
  const result: number[] = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const monthKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const monthPings = pings.filter(p => {
      const pd = new Date(p.timestamp);
      const pk = `${pd.getFullYear()}-${String(pd.getMonth() + 1).padStart(2, "0")}`;
      return pk === monthKey;
    });
    result.push(monthPings.length);
  }
  return result;
}
