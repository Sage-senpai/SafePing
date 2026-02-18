import React, { useState, useEffect } from "react";
import {
  StyleSheet,
  View,
  Text,
  ScrollView,
  Platform,
  Pressable,
  TextInput,
  Switch,
  Alert,
  Linking,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import * as Clipboard from "expo-clipboard";
import { Ionicons, Feather, MaterialCommunityIcons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import Colors from "@/constants/colors";
import { useSafePing } from "@/lib/safeping-context";
import { shortenAddress } from "@/lib/storage";
import { requestNotificationPermission } from "@/lib/notifications";
import { getSKRBalance, getSOLBalance, getExplorerUrl, SOLANA_CLUSTER } from "@/lib/solana";
import { isMWASupported } from "@/lib/mwa";
import Card from "@/components/Card";
import WalletConnectSheet from "@/components/WalletConnectSheet";
import Tooltip from "@/components/Tooltip";

const HOURS = Array.from({ length: 24 }, (_, i) => i);

function formatHour(h: number): string {
  const ampm = h >= 12 ? "PM" : "AM";
  const hr = h % 12 === 0 ? 12 : h % 12;
  return `${hr}:00 ${ampm}`;
}

export default function SettingsScreen() {
  const insets = useSafeAreaInsets();
  const { settings, updateSettings, refreshData, wallet, connectWallet, connectWalletMWA, disconnectWallet } = useSafePing();
  const [editingName, setEditingName] = useState(false);
  const [nameInput, setNameInput] = useState(settings.userName);
  const [showWalletSheet, setShowWalletSheet] = useState(false);
  const [skrBalance, setSkrBalance] = useState<number | null>(null);
  const [solBalance, setSolBalance] = useState<number | null>(null);
  const webTopInset = Platform.OS === "web" ? 67 : 0;

  // Fetch on-chain balances when wallet is connected
  useEffect(() => {
    if (!wallet?.address) {
      setSkrBalance(null);
      setSolBalance(null);
      return;
    }
    getSKRBalance(wallet.address).then(setSkrBalance).catch(() => setSkrBalance(0));
    getSOLBalance(wallet.address).then(setSolBalance).catch(() => setSolBalance(0));
  }, [wallet?.address]);

  const handleSaveName = async () => {
    const trimmed = nameInput.trim();
    if (trimmed) {
      await updateSettings({ userName: trimmed });
    } else {
      setNameInput(settings.userName);
    }
    setEditingName(false);
  };

  const handleToggleNotifications = async (val: boolean) => {
    if (val && Platform.OS !== "web") {
      const granted = await requestNotificationPermission();
      if (!granted) {
        Alert.alert("Permission Required", "Please enable notifications in your device settings.");
        return;
      }
    }
    await updateSettings({ notificationsEnabled: val });
    if (Platform.OS !== "web") {
      Haptics.selectionAsync();
    }
  };

  const handleCopyWalletAddress = async () => {
    if (!wallet) return;
    try {
      await Clipboard.setStringAsync(wallet.address);
      Alert.alert("Copied", "Wallet address copied to clipboard.");
    } catch {
      Alert.alert("Error", "Unable to copy to clipboard.");
    }
  };

  const handleDisconnectWallet = () => {
    Alert.alert(
      "Disconnect Wallet",
      "Remove your connected wallet?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Disconnect",
          style: "destructive",
          onPress: async () => {
            await disconnectWallet();
            if (Platform.OS !== "web") {
              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
            }
          },
        },
      ]
    );
  };

  const handleClearData = () => {
    Alert.alert(
      "Clear All Data",
      "This will delete all your pings, contacts, and reset your streak. This cannot be undone.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Clear Everything",
          style: "destructive",
          onPress: async () => {
            await AsyncStorage.clear();
            await refreshData();
            if (Platform.OS !== "web") {
              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
            }
          },
        },
      ]
    );
  };

  const cycleHour = async (field: "checkInWindowStart" | "checkInWindowEnd", direction: 1 | -1) => {
    const current = settings[field];
    const next = (current + direction + 24) % 24;
    if (Platform.OS !== "web") {
      Haptics.selectionAsync();
    }
    await updateSettings({ [field]: next });
  };

  return (
    <View style={styles.screen}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.content,
          {
            paddingTop: (Platform.OS === "web" ? webTopInset : insets.top) + 16,
            paddingBottom: Platform.OS === "web" ? 34 + 84 : insets.bottom + 100,
          },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.title}>Settings</Text>

        <Card title="Profile">
          <Pressable
            onPress={() => {
              setEditingName(true);
              setNameInput(settings.userName);
            }}
            style={styles.settingRow}
          >
            <View style={styles.settingLeft}>
              <View style={[styles.settingIcon, { backgroundColor: Colors.safeGlow }]}>
                <Ionicons name="person" size={18} color={Colors.neonGreen} />
              </View>
              <View>
                <Text style={styles.settingLabel}>Display Name</Text>
                {editingName ? (
                  <TextInput
                    style={styles.nameInput}
                    value={nameInput}
                    onChangeText={setNameInput}
                    onBlur={handleSaveName}
                    onSubmitEditing={handleSaveName}
                    autoFocus
                    returnKeyType="done"
                    placeholderTextColor={Colors.textMuted}
                  />
                ) : (
                  <Text style={styles.settingValue}>{settings.userName}</Text>
                )}
              </View>
            </View>
            {!editingName && (
              <Feather name="edit-2" size={16} color={Colors.textMuted} />
            )}
          </Pressable>
        </Card>

        <Card title="Wallet">
          {wallet ? (
            <>
              <View style={styles.walletConnected}>
                <View style={styles.settingLeft}>
                  <View style={[styles.settingIcon, { backgroundColor: Colors.safeGlow }]}>
                    <MaterialCommunityIcons name="wallet" size={18} color={Colors.neonGreen} />
                  </View>
                  <View style={{ gap: 2 }}>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                      <Text style={styles.settingLabel}>
                        {wallet.provider.charAt(0).toUpperCase() + wallet.provider.slice(1)}
                      </Text>
                      {wallet.authToken && (
                        <View style={styles.mwaBadge}>
                          <Text style={styles.mwaBadgeText}>MWA</Text>
                        </View>
                      )}
                    </View>
                    <Text style={[styles.settingValue, { color: Colors.neonGreen }]}>
                      {shortenAddress(wallet.address)}
                    </Text>
                    <Text style={styles.clusterLabel}>
                      {SOLANA_CLUSTER === "devnet" ? "Devnet" : "Mainnet"}
                    </Text>
                  </View>
                </View>
                <View style={styles.walletActions}>
                  <Pressable
                    onPress={handleCopyWalletAddress}
                    style={({ pressed }) => [styles.copyBtn, { opacity: pressed ? 0.7 : 1 }]}
                  >
                    <Ionicons name="copy-outline" size={16} color={Colors.neonGreen} />
                  </Pressable>
                  <Pressable onPress={handleDisconnectWallet}>
                    <Ionicons name="close-circle" size={22} color={Colors.textMuted} />
                  </Pressable>
                </View>
              </View>

              {/* On-chain balances */}
              <View style={styles.balanceRow}>
                <View style={styles.balanceItem}>
                  <Text style={styles.balanceValue}>
                    {solBalance !== null ? solBalance.toFixed(4) : "—"}
                  </Text>
                  <Text style={styles.balanceLabel}>SOL</Text>
                </View>
                <View style={styles.balanceDivider} />
                <View style={styles.balanceItem}>
                  <Text style={[styles.balanceValue, { color: Colors.neonGreen }]}>
                    {skrBalance !== null ? skrBalance.toLocaleString() : "—"}
                  </Text>
                  <Text style={styles.balanceLabel}>$SKR</Text>
                </View>
                <View style={styles.balanceDivider} />
                <Pressable
                  style={styles.balanceItem}
                  onPress={() =>
                    Linking.openURL(
                      `https://explorer.solana.com/address/${wallet.address}${SOLANA_CLUSTER === "devnet" ? "?cluster=devnet" : ""}`
                    )
                  }
                >
                  <Ionicons name="open-outline" size={14} color={Colors.textMuted} />
                  <Text style={styles.balanceLabel}>Explorer</Text>
                </Pressable>
              </View>

              {/* SKR earn section */}
              <View style={styles.skrEarnRow}>
                <Ionicons name="flash" size={14} color={Colors.sickYellow} />
                <Text style={styles.skrEarnText}>
                  Earn $SKR for daily ping streaks — coming with mainnet launch
                </Text>
              </View>
            </>
          ) : (
            <Pressable
              onPress={() => setShowWalletSheet(true)}
              style={({ pressed }) => [styles.connectWalletBtn, { opacity: pressed ? 0.7 : 1 }]}
            >
              <MaterialCommunityIcons name="wallet-plus-outline" size={20} color={Colors.neonGreen} />
              <Text style={styles.connectWalletText}>Connect Wallet</Text>
              <Ionicons name="chevron-forward" size={16} color={Colors.textMuted} />
            </Pressable>
          )}
        </Card>

        <Card title="Notifications">
          <View style={styles.settingRow}>
            <View style={styles.settingLeft}>
              <View style={[styles.settingIcon, { backgroundColor: Colors.yellowGlow }]}>
                <Ionicons name="notifications" size={18} color={Colors.sickYellow} />
              </View>
              <View>
                <Text style={styles.settingLabel}>Push Notifications</Text>
                <Text style={styles.settingDesc}>Ping received & missed alerts</Text>
              </View>
            </View>
            <Switch
              value={settings.notificationsEnabled}
              onValueChange={handleToggleNotifications}
              trackColor={{ false: Colors.borderDark, true: Colors.neonGreen + "60" }}
              thumbColor={settings.notificationsEnabled ? Colors.neonGreen : Colors.textMuted}
            />
          </View>
        </Card>

        <Card title="Check-In Window">
          <Text style={styles.windowDesc}>
            Set the time window for your daily check-in. A missed ping during this window triggers an alert.
          </Text>

          <View style={styles.timeRow}>
            <Text style={styles.timeLabel}>Start</Text>
            <View style={styles.timePicker}>
              <Pressable
                onPress={() => cycleHour("checkInWindowStart", -1)}
                style={styles.timeArrow}
              >
                <Ionicons name="chevron-back" size={16} color={Colors.textSecondary} />
              </Pressable>
              <Text style={styles.timeValue}>
                {formatHour(settings.checkInWindowStart)}
              </Text>
              <Pressable
                onPress={() => cycleHour("checkInWindowStart", 1)}
                style={styles.timeArrow}
              >
                <Ionicons name="chevron-forward" size={16} color={Colors.textSecondary} />
              </Pressable>
            </View>
          </View>

          <View style={[styles.timeRow, { borderTopWidth: 1, borderTopColor: Colors.borderDark }]}>
            <Text style={styles.timeLabel}>End</Text>
            <View style={styles.timePicker}>
              <Pressable
                onPress={() => cycleHour("checkInWindowEnd", -1)}
                style={styles.timeArrow}
              >
                <Ionicons name="chevron-back" size={16} color={Colors.textSecondary} />
              </Pressable>
              <Text style={styles.timeValue}>
                {formatHour(settings.checkInWindowEnd)}
              </Text>
              <Pressable
                onPress={() => cycleHour("checkInWindowEnd", 1)}
                style={styles.timeArrow}
              >
                <Ionicons name="chevron-forward" size={16} color={Colors.textSecondary} />
              </Pressable>
            </View>
          </View>
        </Card>

        <Card title="Preferences">
          <Tooltip id="settings_gps" message="Enable to share your location with pings" position="below">
          <View style={styles.settingRow}>
            <View style={styles.settingLeft}>
              <View style={[styles.settingIcon, { backgroundColor: Colors.yellowGlow }]}>
                <Ionicons name="navigate" size={18} color={Colors.sickYellow} />
              </View>
              <View>
                <Text style={styles.settingLabel}>GPS Snapshot</Text>
                <Text style={styles.settingDesc}>Attach coarse location to pings</Text>
              </View>
            </View>
            <Switch
              value={settings.gpsEnabled}
              onValueChange={async (val) => {
                await updateSettings({ gpsEnabled: val });
                if (Platform.OS !== "web") {
                  Haptics.selectionAsync();
                }
              }}
              trackColor={{ false: Colors.borderDark, true: Colors.neonGreen + "60" }}
              thumbColor={settings.gpsEnabled ? Colors.neonGreen : Colors.textMuted}
            />
          </View>
          </Tooltip>
        </Card>

        <Card title="Data">
          <Pressable
            onPress={handleClearData}
            style={({ pressed }) => [styles.dangerRow, { opacity: pressed ? 0.7 : 1 }]}
          >
            <View style={styles.settingLeft}>
              <View style={[styles.settingIcon, { backgroundColor: Colors.alertDim }]}>
                <Ionicons name="trash" size={18} color={Colors.alert} />
              </View>
              <View>
                <Text style={[styles.settingLabel, { color: Colors.alert }]}>
                  Clear All Data
                </Text>
                <Text style={styles.settingDesc}>Reset pings, contacts, and streaks</Text>
              </View>
            </View>
          </Pressable>
        </Card>

        <View style={styles.footer}>
          <Text style={styles.footerText}>SafePing v1.0</Text>
          <Text style={styles.footerDesc}>
            Private Safety Beacon
          </Text>
        </View>
      </ScrollView>

      <WalletConnectSheet
        visible={showWalletSheet}
        onClose={() => setShowWalletSheet(false)}
        onConnect={(address, provider) => {
          connectWallet(address, provider);
          setShowWalletSheet(false);
        }}
        onConnectMWA={isMWASupported() ? async () => {
          await connectWalletMWA();
          setShowWalletSheet(false);
        } : undefined}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.deepBlack,
  },
  scroll: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 20,
    gap: 16,
  },
  title: {
    fontSize: 28,
    fontFamily: "SpaceMono_700Bold",
    color: Colors.textPrimary,
  },
  settingRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 4,
  },
  settingLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    flex: 1,
  },
  settingIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  settingLabel: {
    fontSize: 14,
    fontFamily: "SpaceMono_700Bold",
    color: Colors.textPrimary,
  },
  settingValue: {
    fontSize: 13,
    fontFamily: "SpaceMono_400Regular",
    color: Colors.textSecondary,
  },
  settingDesc: {
    fontSize: 11,
    fontFamily: "SpaceMono_400Regular",
    color: Colors.textMuted,
    marginTop: 1,
  },
  nameInput: {
    fontSize: 14,
    fontFamily: "SpaceMono_400Regular",
    color: Colors.neonGreen,
    paddingVertical: 2,
    minWidth: 120,
  },
  walletConnected: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 4,
  },
  walletActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  copyBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: Colors.safeGlow,
    alignItems: "center",
    justifyContent: "center",
  },
  connectWalletBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 8,
  },
  connectWalletText: {
    flex: 1,
    fontSize: 14,
    fontFamily: "SpaceMono_700Bold",
    color: Colors.neonGreen,
  },
  windowDesc: {
    fontSize: 12,
    fontFamily: "SpaceMono_400Regular",
    color: Colors.textMuted,
    lineHeight: 18,
    marginBottom: 12,
  },
  timeRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 12,
  },
  timeLabel: {
    fontSize: 14,
    fontFamily: "SpaceMono_700Bold",
    color: Colors.textSecondary,
  },
  timePicker: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: Colors.surfaceDark,
    borderRadius: 10,
    paddingHorizontal: 4,
    paddingVertical: 4,
  },
  timeArrow: {
    width: 32,
    height: 32,
    alignItems: "center",
    justifyContent: "center",
  },
  timeValue: {
    fontSize: 14,
    fontFamily: "SpaceMono_700Bold",
    color: Colors.neonGreen,
    minWidth: 80,
    textAlign: "center",
  },
  dangerRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 4,
  },
  mwaBadge: {
    backgroundColor: Colors.neonGreen + "20",
    borderRadius: 5,
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderWidth: 1,
    borderColor: Colors.neonGreen + "60",
  },
  mwaBadgeText: {
    fontSize: 9,
    fontFamily: "SpaceMono_700Bold",
    color: Colors.neonGreen,
    letterSpacing: 0.5,
  },
  clusterLabel: {
    fontSize: 10,
    fontFamily: "SpaceMono_400Regular",
    color: Colors.textMuted,
  },
  balanceRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.surfaceDark,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.borderDark,
    marginTop: 10,
    overflow: "hidden",
  },
  balanceItem: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 12,
    gap: 3,
  },
  balanceDivider: {
    width: 1,
    height: 32,
    backgroundColor: Colors.borderDark,
  },
  balanceValue: {
    fontSize: 14,
    fontFamily: "SpaceMono_700Bold",
    color: Colors.textPrimary,
  },
  balanceLabel: {
    fontSize: 9,
    fontFamily: "SpaceMono_400Regular",
    color: Colors.textMuted,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  skrEarnRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: Colors.borderDark,
  },
  skrEarnText: {
    flex: 1,
    fontSize: 11,
    fontFamily: "SpaceMono_400Regular",
    color: Colors.textMuted,
    lineHeight: 16,
  },
  footer: {
    alignItems: "center",
    paddingVertical: 20,
    gap: 4,
  },
  footerText: {
    fontSize: 13,
    fontFamily: "SpaceMono_700Bold",
    color: Colors.textMuted,
  },
  footerDesc: {
    fontSize: 11,
    fontFamily: "SpaceMono_400Regular",
    color: Colors.textMuted,
  },
});
