import React, { useState, useRef } from "react";
import {
  StyleSheet,
  View,
  Text,
  TextInput,
  Pressable,
  FlatList,
  Alert,
  Platform,
  KeyboardAvoidingView,
  Linking,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import * as Contacts from "expo-contacts";
import * as Clipboard from "expo-clipboard";
import { Ionicons, Feather, MaterialCommunityIcons } from "@expo/vector-icons";
import Colors from "@/constants/colors";
import { useSafePing } from "@/lib/safeping-context";
import { shortenAddress, isValidSolanaAddress } from "@/lib/storage";
import WalletConnectSheet from "@/components/WalletConnectSheet";
import Tooltip from "@/components/Tooltip";

type AddMode = "name" | "wallet" | "phone" | null;

export default function ContactsScreen() {
  const insets = useSafeAreaInsets();
  const { contacts, addContact, removeContact, updateContact, wallet, connectWallet, disconnectWallet } = useSafePing();
  const [newName, setNewName] = useState("");
  const [walletAddr, setWalletAddr] = useState("");
  const [walletName, setWalletName] = useState("");
  const [addMode, setAddMode] = useState<AddMode>(null);
  const [showWalletSheet, setShowWalletSheet] = useState(false);
  const [isLoadingContacts, setIsLoadingContacts] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState("");
  const inputRef = useRef<TextInput>(null);
  const webTopInset = Platform.OS === "web" ? 67 : 0;

  const handleAddManual = async () => {
    const trimmed = newName.trim();
    if (!trimmed) return;
    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
    await addContact(trimmed, undefined, "manual");
    setNewName("");
    setAddMode(null);
  };

  const handleAddWalletContact = async () => {
    const name = walletName.trim();
    const addr = walletAddr.trim();
    if (!name || !addr) return;

    if (!isValidSolanaAddress(addr)) {
      Alert.alert("Invalid Address", "Please enter a valid Solana wallet address (32-44 Base58 characters).");
      return;
    }

    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
    await addContact(name, addr, "wallet");
    setWalletName("");
    setWalletAddr("");
    setAddMode(null);
  };

  const handlePasteWalletAddr = async () => {
    try {
      const text = await Clipboard.getStringAsync();
      if (text) {
        setWalletAddr(text.trim());
      }
    } catch {
      Alert.alert("Error", "Unable to read clipboard.");
    }
  };

  const handleCopyAddress = async (address: string) => {
    try {
      await Clipboard.setStringAsync(address);
      Alert.alert("Copied", "Wallet address copied to clipboard.");
    } catch {
      Alert.alert("Error", "Unable to copy to clipboard.");
    }
  };

  const handleEditName = (id: string, currentName: string) => {
    setEditingId(id);
    setEditingName(currentName);
  };

  const handleSaveEdit = async () => {
    if (!editingId) return;
    const trimmed = editingName.trim();
    if (trimmed) {
      await updateContact(editingId, { name: trimmed });
    }
    setEditingId(null);
    setEditingName("");
  };

  const handleImportContacts = async () => {
    if (Platform.OS === "web") {
      Alert.alert("Not Available", "Phone contacts are not available on web.");
      return;
    }

    setIsLoadingContacts(true);
    try {
      const { status } = await Contacts.requestPermissionsAsync();
      if (status !== "granted") {
        Alert.alert(
          "Permission Required",
          "Please grant contacts permission to import your phone contacts.",
          [
            { text: "Cancel", style: "cancel" },
            {
              text: "Open Settings",
              onPress: () => {
                try { Linking.openSettings(); } catch {}
              },
            },
          ]
        );
        setIsLoadingContacts(false);
        return;
      }

      const { data } = await Contacts.getContactsAsync({
        fields: [Contacts.Fields.Name, Contacts.Fields.PhoneNumbers],
        sort: Contacts.SortTypes.FirstName,
      });

      if (!data || data.length === 0) {
        Alert.alert("No Contacts", "No contacts found on this device.");
        setIsLoadingContacts(false);
        return;
      }

      const existingNames = new Set(contacts.map(c => c.name.toLowerCase()));
      const importable = data
        .filter(c => c.name && !existingNames.has(c.name.toLowerCase()))
        .slice(0, 50);

      if (importable.length === 0) {
        Alert.alert("All Imported", "All your phone contacts are already in your circle.");
        setIsLoadingContacts(false);
        return;
      }

      Alert.alert(
        "Import Contacts",
        `Found ${importable.length} contacts to import. Select specific ones or import all?`,
        [
          { text: "Cancel", style: "cancel" },
          {
            text: `Import Top 10`,
            onPress: async () => {
              const toImport = importable.slice(0, 10);
              for (const c of toImport) {
                if (c.name) {
                  await addContact(c.name, undefined, "phone");
                }
              }
              if (Platform.OS !== "web") {
                Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
              }
            },
          },
          {
            text: `Import All (${importable.length})`,
            onPress: async () => {
              for (const c of importable) {
                if (c.name) {
                  await addContact(c.name, undefined, "phone");
                }
              }
              if (Platform.OS !== "web") {
                Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
              }
            },
          },
        ]
      );
    } catch (err) {
      Alert.alert("Error", "Failed to access contacts.");
    }
    setIsLoadingContacts(false);
  };

  const handleRemove = (id: string, name: string) => {
    Alert.alert(
      "Remove Contact",
      `Remove ${name} from your family circle?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Remove",
          style: "destructive",
          onPress: async () => {
            if (Platform.OS !== "web") {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            }
            await removeContact(id);
          },
        },
      ]
    );
  };

  const sourceIcon = (source: string) => {
    switch (source) {
      case "wallet": return "wallet-outline" as const;
      case "phone": return "call-outline" as const;
      default: return "person-outline" as const;
    }
  };

  const sourceLabel = (source: string) => {
    switch (source) {
      case "wallet": return "Wallet Contact";
      case "phone": return "Phone Contact";
      default: return "Manual Contact";
    }
  };

  const renderContact = ({ item }: { item: typeof contacts[0] }) => (
    <Pressable
      onLongPress={() => handleRemove(item.id, item.name)}
      style={({ pressed }) => [styles.contactRow, { opacity: pressed ? 0.7 : 1 }]}
    >
      <View style={[styles.avatar, { backgroundColor: item.color + "20", borderColor: item.color + "40" }]}>
        <Text style={[styles.initials, { color: item.color }]}>{item.initials}</Text>
      </View>
      <View style={styles.contactInfo}>
        {editingId === item.id ? (
          <TextInput
            style={styles.editNameInput}
            value={editingName}
            onChangeText={setEditingName}
            onBlur={handleSaveEdit}
            onSubmitEditing={handleSaveEdit}
            autoFocus
            returnKeyType="done"
          />
        ) : (
          <Pressable onPress={() => handleEditName(item.id, item.name)}>
            <Text style={styles.contactName}>{item.name}</Text>
          </Pressable>
        )}
        <View style={styles.contactMeta}>
          <Ionicons name={sourceIcon(item.source || "manual")} size={11} color={Colors.textMuted} />
          <Text style={styles.contactSub}>{sourceLabel(item.source || "manual")}</Text>
        </View>
        {item.walletAddress ? (
          <Pressable
            onPress={() => handleCopyAddress(item.walletAddress!)}
            style={styles.walletTagRow}
          >
            <Text style={styles.walletTag}>{shortenAddress(item.walletAddress)}</Text>
            <Ionicons name="copy-outline" size={10} color={Colors.neonGreen + "80"} />
          </Pressable>
        ) : null}
      </View>
      <Pressable onPress={() => handleRemove(item.id, item.name)} hitSlop={12}>
        <Ionicons name="close-circle" size={22} color={Colors.textMuted} />
      </Pressable>
    </Pressable>
  );

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      keyboardVerticalOffset={90}
    >
      <View style={styles.screen}>
        <View
          style={[
            styles.topSection,
            { paddingTop: (Platform.OS === "web" ? webTopInset : insets.top) + 16 },
          ]}
        >
          <View style={styles.titleRow}>
            <Text style={styles.title}>Circle</Text>
            <Tooltip id="contacts_add" message="Add contacts to your safety circle" position="below">
              <View style={styles.actionBtns}>
                <Pressable
                  onPress={handleImportContacts}
                  disabled={isLoadingContacts}
                  style={({ pressed }) => [styles.iconBtn, { opacity: isLoadingContacts ? 0.4 : pressed ? 0.7 : 1 }]}
                >
                  <Ionicons name="phone-portrait-outline" size={20} color={Colors.neonGreen} />
                </Pressable>
                <Pressable
                  onPress={() => setAddMode(addMode === "wallet" ? null : "wallet")}
                  style={({ pressed }) => [
                    styles.iconBtn,
                    addMode === "wallet" && styles.iconBtnActive,
                    { opacity: pressed ? 0.7 : 1 },
                  ]}
                >
                  <MaterialCommunityIcons name="wallet-outline" size={20} color={addMode === "wallet" ? Colors.deepBlack : Colors.neonGreen} />
                </Pressable>
                <Pressable
                  onPress={() => {
                    const newMode = addMode === "name" ? null : "name";
                    setAddMode(newMode);
                    if (newMode === "name") {
                      setTimeout(() => inputRef.current?.focus(), 100);
                    }
                  }}
                  style={({ pressed }) => [
                    styles.iconBtn,
                    addMode === "name" && styles.iconBtnActive,
                    { opacity: pressed ? 0.7 : 1 },
                  ]}
                >
                  <Ionicons
                    name={addMode === "name" ? "close" : "add"}
                    size={22}
                    color={addMode === "name" ? Colors.deepBlack : Colors.neonGreen}
                  />
                </Pressable>
              </View>
            </Tooltip>
          </View>

          {addMode === "name" && (
            <View style={styles.inputRow}>
              <TextInput
                ref={inputRef}
                style={styles.input}
                placeholder="Contact name..."
                placeholderTextColor={Colors.textMuted}
                value={newName}
                onChangeText={setNewName}
                onSubmitEditing={handleAddManual}
                returnKeyType="done"
                autoFocus
              />
              <Pressable
                onPress={handleAddManual}
                disabled={!newName.trim()}
                style={({ pressed }) => [
                  styles.sendBtn,
                  {
                    opacity: !newName.trim() ? 0.3 : pressed ? 0.7 : 1,
                    backgroundColor: newName.trim() ? Colors.neonGreen : Colors.borderDark,
                  },
                ]}
              >
                <Ionicons name="checkmark" size={20} color={Colors.deepBlack} />
              </Pressable>
            </View>
          )}

          {addMode === "wallet" && (
            <View style={styles.walletInputs}>
              <TextInput
                style={styles.input}
                placeholder="Nickname for this contact..."
                placeholderTextColor={Colors.textMuted}
                value={walletName}
                onChangeText={setWalletName}
                returnKeyType="next"
                autoFocus
              />
              <View style={styles.inputRow}>
                <TextInput
                  style={styles.input}
                  placeholder="Solana wallet address..."
                  placeholderTextColor={Colors.textMuted}
                  value={walletAddr}
                  onChangeText={setWalletAddr}
                  autoCapitalize="none"
                  autoCorrect={false}
                  returnKeyType="done"
                  onSubmitEditing={handleAddWalletContact}
                />
                <Pressable
                  onPress={handlePasteWalletAddr}
                  style={({ pressed }) => [styles.pasteBtn, { opacity: pressed ? 0.7 : 1 }]}
                >
                  <Ionicons name="clipboard" size={18} color={Colors.neonGreen} />
                </Pressable>
              </View>
              <Pressable
                onPress={handleAddWalletContact}
                disabled={!walletName.trim() || !walletAddr.trim()}
                style={({ pressed }) => [
                  styles.walletAddBtn,
                  {
                    opacity: (!walletName.trim() || !walletAddr.trim()) ? 0.3 : pressed ? 0.7 : 1,
                    backgroundColor: (walletName.trim() && walletAddr.trim())
                      ? Colors.neonGreen
                      : Colors.borderDark,
                  },
                ]}
              >
                <MaterialCommunityIcons name="wallet-plus" size={18} color={Colors.deepBlack} />
                <Text style={styles.walletAddText}>Add Wallet Contact</Text>
              </Pressable>
            </View>
          )}
        </View>

        {wallet && (
          <View style={styles.walletBanner}>
            <View style={styles.walletBannerLeft}>
              <MaterialCommunityIcons name="wallet" size={16} color={Colors.neonGreen} />
              <Text style={styles.walletBannerAddr} numberOfLines={1}>
                {shortenAddress(wallet.address)}
              </Text>
            </View>
            <Text style={styles.walletBannerProvider}>{wallet.provider}</Text>
          </View>
        )}

        <FlatList
          data={contacts}
          keyExtractor={(item) => item.id}
          renderItem={renderContact}
          extraData={editingId}
          contentContainerStyle={[
            styles.list,
            { paddingBottom: Platform.OS === "web" ? 34 + 84 : insets.bottom + 100 },
          ]}
          scrollEnabled={contacts.length > 0}
          ListEmptyComponent={
            <View style={styles.empty}>
              <View style={styles.emptyIconWrap}>
                <Feather name="users" size={40} color={Colors.textMuted} />
              </View>
              <Text style={styles.emptyTitle}>No contacts yet</Text>
              <Text style={styles.emptyDesc}>
                Add family members via name, wallet address, or import from your phone contacts.
              </Text>
              <View style={styles.emptyActions}>
                <Pressable
                  onPress={() => {
                    setAddMode("name");
                    setTimeout(() => inputRef.current?.focus(), 100);
                  }}
                  style={({ pressed }) => [styles.emptyBtn, { opacity: pressed ? 0.7 : 1 }]}
                >
                  <Ionicons name="add" size={16} color={Colors.deepBlack} />
                  <Text style={styles.emptyBtnText}>By Name</Text>
                </Pressable>
                <Pressable
                  onPress={() => setAddMode("wallet")}
                  style={({ pressed }) => [styles.emptyBtnAlt, { opacity: pressed ? 0.7 : 1 }]}
                >
                  <MaterialCommunityIcons name="wallet-outline" size={16} color={Colors.neonGreen} />
                  <Text style={styles.emptyBtnAltText}>By Wallet</Text>
                </Pressable>
                <Pressable
                  onPress={handleImportContacts}
                  style={({ pressed }) => [styles.emptyBtnAlt, { opacity: pressed ? 0.7 : 1 }]}
                >
                  <Ionicons name="phone-portrait-outline" size={16} color={Colors.neonGreen} />
                  <Text style={styles.emptyBtnAltText}>Phone</Text>
                </Pressable>
              </View>
            </View>
          }
        />
      </View>

      <WalletConnectSheet
        visible={showWalletSheet}
        onClose={() => setShowWalletSheet(false)}
        onConnect={(address, provider) => {
          connectWallet(address, provider);
          setShowWalletSheet(false);
        }}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.deepBlack,
  },
  topSection: {
    paddingHorizontal: 20,
    gap: 10,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderDark,
  },
  titleRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  title: {
    fontSize: 28,
    fontFamily: "SpaceMono_700Bold",
    color: Colors.textPrimary,
  },
  actionBtns: {
    flexDirection: "row",
    gap: 8,
  },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.cardDark,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: Colors.borderGlow,
  },
  iconBtnActive: {
    backgroundColor: Colors.neonGreen,
    borderColor: Colors.neonGreen,
  },
  inputRow: {
    flexDirection: "row",
    gap: 10,
  },
  input: {
    flex: 1,
    height: 44,
    backgroundColor: Colors.cardDark,
    borderRadius: 12,
    paddingHorizontal: 16,
    fontSize: 14,
    fontFamily: "SpaceMono_400Regular",
    color: Colors.textPrimary,
    borderWidth: 1,
    borderColor: Colors.borderDark,
  },
  sendBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  pasteBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: Colors.cardDark,
    borderWidth: 1,
    borderColor: Colors.borderGlow,
    alignItems: "center",
    justifyContent: "center",
  },
  walletInputs: {
    gap: 8,
  },
  walletAddBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    height: 44,
    borderRadius: 12,
  },
  walletAddText: {
    fontSize: 13,
    fontFamily: "SpaceMono_700Bold",
    color: Colors.deepBlack,
  },
  walletBanner: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginHorizontal: 20,
    marginTop: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: Colors.safeGlow,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.borderGlow,
  },
  walletBannerLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  walletBannerAddr: {
    fontSize: 12,
    fontFamily: "SpaceMono_700Bold",
    color: Colors.neonGreen,
  },
  walletBannerProvider: {
    fontSize: 10,
    fontFamily: "SpaceMono_400Regular",
    color: Colors.textMuted,
    textTransform: "uppercase",
    letterSpacing: 1,
  },
  list: {
    paddingHorizontal: 20,
    paddingTop: 12,
    gap: 2,
  },
  contactRow: {
    flexDirection: "row",
    alignItems: "center",
    padding: 14,
    backgroundColor: Colors.cardDark,
    borderRadius: 14,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: Colors.borderDark,
    gap: 12,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1.5,
  },
  initials: {
    fontSize: 15,
    fontFamily: "SpaceMono_700Bold",
    letterSpacing: 1,
  },
  contactInfo: {
    flex: 1,
    gap: 2,
  },
  contactName: {
    fontSize: 15,
    fontFamily: "SpaceMono_700Bold",
    color: Colors.textPrimary,
  },
  editNameInput: {
    fontSize: 15,
    fontFamily: "SpaceMono_700Bold",
    color: Colors.neonGreen,
    paddingVertical: 0,
    borderBottomWidth: 1,
    borderBottomColor: Colors.neonGreen,
  },
  contactMeta: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  contactSub: {
    fontSize: 11,
    fontFamily: "SpaceMono_400Regular",
    color: Colors.textMuted,
  },
  walletTagRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 1,
  },
  walletTag: {
    fontSize: 10,
    fontFamily: "SpaceMono_400Regular",
    color: Colors.neonGreen + "80",
  },
  empty: {
    alignItems: "center",
    paddingTop: 80,
    paddingHorizontal: 40,
    gap: 12,
  },
  emptyIconWrap: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: Colors.cardDark,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 8,
    borderWidth: 1,
    borderColor: Colors.borderDark,
  },
  emptyTitle: {
    fontSize: 18,
    fontFamily: "SpaceMono_700Bold",
    color: Colors.textPrimary,
  },
  emptyDesc: {
    fontSize: 13,
    fontFamily: "SpaceMono_400Regular",
    color: Colors.textMuted,
    textAlign: "center",
    lineHeight: 20,
  },
  emptyActions: {
    flexDirection: "row",
    gap: 8,
    marginTop: 8,
  },
  emptyBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: Colors.neonGreen,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
  },
  emptyBtnText: {
    fontSize: 12,
    fontFamily: "SpaceMono_700Bold",
    color: Colors.deepBlack,
  },
  emptyBtnAlt: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: Colors.cardDark,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.borderGlow,
  },
  emptyBtnAltText: {
    fontSize: 12,
    fontFamily: "SpaceMono_700Bold",
    color: Colors.neonGreen,
  },
});
