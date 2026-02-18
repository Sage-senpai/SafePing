import React, { useState } from "react";
import {
  StyleSheet,
  View,
  Text,
  Pressable,
  TextInput,
  Modal,
  Platform,
  KeyboardAvoidingView,
  Alert,
  ActivityIndicator,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import * as Clipboard from "expo-clipboard";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import Colors from "@/constants/colors";
import { isValidSolanaAddress } from "@/lib/storage";
import { isMWASupported } from "@/lib/mwa";

interface WalletConnectSheetProps {
  visible: boolean;
  onClose: () => void;
  onConnect: (address: string, provider: "phantom" | "solflare" | "backpack") => void;
  /** Called when MWA connect is requested (Android only) */
  onConnectMWA?: () => Promise<void>;
}

type WalletProvider = "phantom" | "solflare" | "backpack";

const WALLETS: { id: WalletProvider; name: string; icon: string; color: string }[] = [
  { id: "phantom", name: "Phantom", icon: "ghost", color: "#AB9FF2" },
  { id: "solflare", name: "Solflare", icon: "white-balance-sunny", color: "#FC7227" },
  { id: "backpack", name: "Backpack", icon: "bag-personal", color: "#E33E3F" },
];

export default function WalletConnectSheet({ visible, onClose, onConnect, onConnectMWA }: WalletConnectSheetProps) {
  const insets = useSafeAreaInsets();
  const [selectedWallet, setSelectedWallet] = useState<WalletProvider | null>(null);
  const [addressInput, setAddressInput] = useState("");
  const [step, setStep] = useState<"select" | "input">("select");
  const [error, setError] = useState("");
  const [isMWAConnecting, setIsMWAConnecting] = useState(false);

  const handleSelectWallet = (provider: WalletProvider) => {
    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
    setSelectedWallet(provider);
    setStep("input");
    setError("");
  };

  const handleDirectInput = () => {
    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
    setSelectedWallet("phantom");
    setStep("input");
    setError("");
  };

  const handleMWAConnect = async () => {
    if (!onConnectMWA) return;
    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    }
    setIsMWAConnecting(true);
    try {
      await onConnectMWA();
      handleClose();
    } catch (e: any) {
      if (!e?.message?.includes("cancelled")) {
        Alert.alert(
          "Wallet Connect Failed",
          e?.message ?? "Make sure Phantom, Solflare, or Backpack is installed.",
          [{ text: "OK" }]
        );
      }
    } finally {
      setIsMWAConnecting(false);
    }
  };

  const handlePasteAddress = async () => {
    try {
      const text = await Clipboard.getStringAsync();
      if (text) {
        setAddressInput(text.trim());
        setError("");
      }
    } catch {
      Alert.alert("Error", "Unable to read clipboard.");
    }
  };

  const handleConnect = () => {
    const trimmed = addressInput.trim();
    if (!trimmed || !selectedWallet) return;

    if (!isValidSolanaAddress(trimmed)) {
      setError("Invalid Solana address. Must be 32-44 Base58 characters.");
      return;
    }

    if (Platform.OS !== "web") {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
    onConnect(trimmed, selectedWallet);
    setAddressInput("");
    setStep("select");
    setSelectedWallet(null);
    setError("");
  };

  const handleClose = () => {
    setAddressInput("");
    setStep("select");
    setSelectedWallet(null);
    setError("");
    onClose();
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={handleClose}
    >
      <Pressable style={styles.overlay} onPress={handleClose}>
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          style={styles.keyboardView}
        >
          <Pressable
            style={[styles.sheet, { paddingBottom: insets.bottom + 20 }]}
            onPress={(e) => e.stopPropagation()}
          >
            <View style={styles.handle} />

            {step === "select" ? (
              <>
                <Text style={styles.sheetTitle}>Connect Wallet</Text>
                <Text style={styles.sheetDesc}>
                  Choose your Solana wallet or paste an address directly
                </Text>

                <View style={styles.walletList}>
                  {/* MWA one-tap connect — Android only */}
                  {isMWASupported() && onConnectMWA && (
                    <Pressable
                      onPress={handleMWAConnect}
                      disabled={isMWAConnecting}
                      style={({ pressed }) => [
                        styles.walletOption,
                        styles.mwaOption,
                        { opacity: isMWAConnecting || pressed ? 0.7 : 1 },
                      ]}
                    >
                      <View style={[styles.walletIcon, { backgroundColor: "#00FF6620" }]}>
                        {isMWAConnecting ? (
                          <ActivityIndicator size="small" color={Colors.neonGreen} />
                        ) : (
                          <Ionicons name="flash" size={24} color={Colors.neonGreen} />
                        )}
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.walletName}>
                          {isMWAConnecting ? "Connecting..." : "Connect with Wallet App"}
                        </Text>
                        <Text style={styles.walletSubLabel}>
                          Phantom · Solflare · Backpack (Android)
                        </Text>
                      </View>
                      {!isMWAConnecting && (
                        <View style={styles.mwaBadge}>
                          <Text style={styles.mwaBadgeText}>MWA</Text>
                        </View>
                      )}
                    </Pressable>
                  )}

                  {WALLETS.map((w) => (
                    <Pressable
                      key={w.id}
                      onPress={() => handleSelectWallet(w.id)}
                      style={({ pressed }) => [
                        styles.walletOption,
                        { opacity: pressed ? 0.7 : 1 },
                      ]}
                    >
                      <View style={[styles.walletIcon, { backgroundColor: w.color + "20" }]}>
                        <MaterialCommunityIcons
                          name={w.icon as any}
                          size={24}
                          color={w.color}
                        />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.walletName}>{w.name}</Text>
                        <Text style={styles.walletSubLabel}>Enter address manually</Text>
                      </View>
                      <Ionicons name="chevron-forward" size={18} color={Colors.textMuted} />
                    </Pressable>
                  ))}

                  <Pressable
                    onPress={handleDirectInput}
                    style={({ pressed }) => [
                      styles.walletOption,
                      styles.directOption,
                      { opacity: pressed ? 0.7 : 1 },
                    ]}
                  >
                    <View style={[styles.walletIcon, { backgroundColor: Colors.safeGlow }]}>
                      <Ionicons name="wallet" size={24} color={Colors.neonGreen} />
                    </View>
                    <Text style={styles.walletName}>Paste Address</Text>
                    <Ionicons name="clipboard-outline" size={18} color={Colors.textMuted} />
                  </Pressable>
                </View>
              </>
            ) : (
              <>
                <View style={styles.backRow}>
                  <Pressable onPress={() => { setStep("select"); setError(""); }}>
                    <Ionicons name="arrow-back" size={22} color={Colors.textSecondary} />
                  </Pressable>
                  <Text style={styles.sheetTitle}>
                    {WALLETS.find(w => w.id === selectedWallet)?.name ?? "Wallet"}
                  </Text>
                  <View style={{ width: 22 }} />
                </View>

                <Text style={styles.sheetDesc}>
                  Paste your Solana wallet address to link your identity
                </Text>

                <View style={styles.inputRow}>
                  <TextInput
                    style={styles.addressInput}
                    placeholder="Solana address (e.g. 7xKX...)"
                    placeholderTextColor={Colors.textMuted}
                    value={addressInput}
                    onChangeText={(text) => { setAddressInput(text); setError(""); }}
                    autoCapitalize="none"
                    autoCorrect={false}
                    returnKeyType="done"
                    onSubmitEditing={handleConnect}
                  />
                  <Pressable
                    onPress={handlePasteAddress}
                    style={({ pressed }) => [styles.pasteBtn, { opacity: pressed ? 0.7 : 1 }]}
                  >
                    <Ionicons name="clipboard" size={18} color={Colors.neonGreen} />
                  </Pressable>
                </View>

                {error ? (
                  <Text style={styles.errorText}>{error}</Text>
                ) : null}

                <Pressable
                  onPress={handleConnect}
                  disabled={!addressInput.trim()}
                  style={({ pressed }) => [
                    styles.connectBtn,
                    {
                      opacity: !addressInput.trim() ? 0.4 : pressed ? 0.8 : 1,
                      backgroundColor: addressInput.trim()
                        ? Colors.neonGreen
                        : Colors.borderDark,
                    },
                  ]}
                >
                  <Ionicons name="link" size={18} color={Colors.deepBlack} />
                  <Text style={styles.connectBtnText}>Connect</Text>
                </Pressable>
              </>
            )}
          </Pressable>
        </KeyboardAvoidingView>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.6)",
    justifyContent: "flex-end",
  },
  keyboardView: {
    justifyContent: "flex-end",
  },
  sheet: {
    backgroundColor: Colors.cardDark,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 24,
    paddingTop: 12,
    borderWidth: 1,
    borderBottomWidth: 0,
    borderColor: Colors.borderDark,
  },
  handle: {
    width: 40,
    height: 4,
    backgroundColor: Colors.textMuted,
    borderRadius: 2,
    alignSelf: "center",
    marginBottom: 20,
  },
  sheetTitle: {
    fontSize: 20,
    fontFamily: "SpaceMono_700Bold",
    color: Colors.textPrimary,
    textAlign: "center",
  },
  sheetDesc: {
    fontSize: 13,
    fontFamily: "SpaceMono_400Regular",
    color: Colors.textMuted,
    textAlign: "center",
    marginTop: 6,
    marginBottom: 20,
    lineHeight: 20,
  },
  backRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  walletList: {
    gap: 8,
    marginBottom: 8,
  },
  walletOption: {
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
    backgroundColor: Colors.surfaceDark,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.borderDark,
    gap: 14,
  },
  directOption: {
    borderColor: Colors.borderGlow,
    borderStyle: "dashed",
  },
  walletIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  walletName: {
    fontSize: 15,
    fontFamily: "SpaceMono_700Bold",
    color: Colors.textPrimary,
  },
  walletSubLabel: {
    fontSize: 11,
    fontFamily: "SpaceMono_400Regular",
    color: Colors.textMuted,
    marginTop: 2,
  },
  mwaOption: {
    borderColor: Colors.neonGreen,
    borderWidth: 1.5,
    backgroundColor: "#00FF660A",
  },
  mwaBadge: {
    backgroundColor: Colors.neonGreen + "20",
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderWidth: 1,
    borderColor: Colors.neonGreen,
  },
  mwaBadgeText: {
    fontSize: 10,
    fontFamily: "SpaceMono_700Bold",
    color: Colors.neonGreen,
    letterSpacing: 0.5,
  },
  inputRow: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 8,
  },
  addressInput: {
    flex: 1,
    height: 50,
    backgroundColor: Colors.surfaceDark,
    borderRadius: 12,
    paddingHorizontal: 16,
    fontSize: 14,
    fontFamily: "SpaceMono_400Regular",
    color: Colors.textPrimary,
    borderWidth: 1,
    borderColor: Colors.borderDark,
  },
  pasteBtn: {
    width: 50,
    height: 50,
    borderRadius: 12,
    backgroundColor: Colors.surfaceDark,
    borderWidth: 1,
    borderColor: Colors.borderGlow,
    alignItems: "center",
    justifyContent: "center",
  },
  errorText: {
    fontSize: 11,
    fontFamily: "SpaceMono_400Regular",
    color: Colors.alert,
    marginBottom: 8,
  },
  connectBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 14,
    borderRadius: 12,
    marginBottom: 8,
  },
  connectBtnText: {
    fontSize: 15,
    fontFamily: "SpaceMono_700Bold",
    color: Colors.deepBlack,
  },
});
