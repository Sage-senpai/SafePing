import React, { useState, useCallback, useRef, useEffect } from "react";
import {
  StyleSheet,
  View,
  Text,
  ScrollView,
  Platform,
  Alert,
  Pressable,
  PanResponder,
  Animated as RNAnimated,
  Dimensions,
  Modal,
  ActivityIndicator,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import { Ionicons } from "@expo/vector-icons";
import Colors from "@/constants/colors";
import { useSafePing } from "@/lib/safeping-context";
import PingButton from "@/components/PingButton";
import StatusLED from "@/components/StatusLED";
import ContactAvatar from "@/components/ContactAvatar";
import Card from "@/components/Card";
import PingHistoryItem from "@/components/PingHistoryItem";
import LiveTimer from "@/components/LiveTimer";
import Tooltip from "@/components/Tooltip";
import { formatTimestamp, formatFullTimestamp } from "@/lib/storage";
import { shortenSignature } from "@/lib/solana";

const SCREEN_WIDTH = Dimensions.get("window").width;
const SWIPE_THRESHOLD = -80;

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const { contacts, pings, settings, sendPing, todayPinged, isSigningTx, lastTxSignature } = useSafePing();
  const [isAnimating, setIsAnimating] = useState(false);
  const [showUnsafeSlider, setShowUnsafeSlider] = useState(false);
  const [isSendingUnsafe, setIsSendingUnsafe] = useState(false);
  const [txToast, setTxToast] = useState<string | null>(null);

  // Show a brief toast when an on-chain signature lands
  useEffect(() => {
    if (lastTxSignature) {
      setTxToast(lastTxSignature);
      const t = setTimeout(() => setTxToast(null), 4000);
      return () => clearTimeout(t);
    }
  }, [lastTxSignature]);

  const swipeX = useRef(new RNAnimated.Value(0)).current;
  const swipeRevealed = useRef(false);

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      onMoveShouldSetPanResponder: (_, gs) => {
        return Math.abs(gs.dx) > 15 && Math.abs(gs.dx) > Math.abs(gs.dy) * 1.5 && gs.dx < 0;
      },
      onPanResponderMove: (_, gs) => {
        if (gs.dx < 0) {
          swipeX.setValue(Math.max(gs.dx, -160));
        }
      },
      onPanResponderRelease: (_, gs) => {
        if (gs.dx < SWIPE_THRESHOLD) {
          RNAnimated.spring(swipeX, {
            toValue: -140,
            useNativeDriver: true,
          }).start();
          swipeRevealed.current = true;
          setShowUnsafeSlider(true);
          if (Platform.OS !== "web") {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
          }
        } else {
          RNAnimated.spring(swipeX, {
            toValue: 0,
            useNativeDriver: true,
          }).start();
          swipeRevealed.current = false;
          setShowUnsafeSlider(false);
        }
      },
    })
  ).current;

  const resetSwipe = () => {
    RNAnimated.spring(swipeX, {
      toValue: 0,
      useNativeDriver: true,
    }).start();
    swipeRevealed.current = false;
    setShowUnsafeSlider(false);
  };

  const handlePing = useCallback(async () => {
    if (isAnimating) return;
    setIsAnimating(true);
    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    }
    try {
      await sendPing("safe");
      setTimeout(() => {
        if (Platform.OS !== "web") {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        }
      }, 300);
    } catch (e) {
      Alert.alert("Error", "Failed to send ping");
    }
    setTimeout(() => setIsAnimating(false), 1000);
  }, [isAnimating, sendPing]);

  const handleUnsafePing = useCallback(async () => {
    if (isSendingUnsafe) return;
    setIsSendingUnsafe(true);
    if (Platform.OS !== "web") {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    }
    try {
      await sendPing("unsafe");
      Alert.alert(
        "ALERT SENT",
        "Not-safe ping sent with your GPS location. Your contacts have been notified.",
        [{ text: "OK", onPress: resetSwipe }]
      );
    } catch (e) {
      Alert.alert("Error", "Failed to send alert");
    }
    setIsSendingUnsafe(false);
  }, [isSendingUnsafe, sendPing]);

  const recentPings = pings.slice(0, 5);
  const status = todayPinged ? "safe" : "pending";
  const webTopInset = Platform.OS === "web" ? 67 : 0;

  return (
    <View style={styles.screen}>
      {/* MWA signing overlay */}
      <Modal visible={isSigningTx} transparent animationType="fade">
        <View style={styles.signingOverlay}>
          <View style={styles.signingCard}>
            <ActivityIndicator size="large" color={Colors.neonGreen} />
            <Text style={styles.signingTitle}>Signing on Solana</Text>
            <Text style={styles.signingDesc}>
              Approve the transaction in your wallet app
            </Text>
          </View>
        </View>
      </Modal>

      {/* On-chain tx confirmation toast */}
      {txToast && (
        <View style={styles.txToast} pointerEvents="none">
          <Ionicons name="checkmark-circle" size={16} color={Colors.neonGreen} />
          <Text style={styles.txToastText}>
            Signed ✓ {shortenSignature(txToast)}
          </Text>
        </View>
      )}
      <View style={styles.swipeContainer} {...panResponder.panHandlers}>
        <View style={styles.unsafeReveal}>
          <View style={styles.unsafeContent}>
            <Ionicons name="warning" size={28} color="#FF3B30" />
            <Text style={styles.unsafeLabel}>NOT SAFE</Text>
            <Pressable
              onPress={handleUnsafePing}
              disabled={isSendingUnsafe}
              style={({ pressed }) => [
                styles.unsafeBtn,
                { opacity: isSendingUnsafe ? 0.5 : pressed ? 0.8 : 1 },
              ]}
            >
              <Ionicons name="alert-circle" size={20} color="#FFF" />
              <Text style={styles.unsafeBtnText}>
                {isSendingUnsafe ? "SENDING..." : "ALERT"}
              </Text>
            </Pressable>
          </View>
        </View>

        <RNAnimated.View
          style={[styles.mainContent, { transform: [{ translateX: swipeX }] }]}
        >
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
            <View style={styles.header}>
              <View>
                <Text style={styles.greeting}>{settings.userName}</Text>
                <View style={styles.statusRow}>
                  <StatusLED status={status} label={todayPinged ? "SAFE" : "PENDING"} />
                </View>
              </View>
              <View style={styles.streakBadge}>
                <Ionicons name="flame" size={18} color={Colors.sickYellow} />
                <Text style={styles.streakText}>{settings.streakCount}</Text>
              </View>
            </View>

            <LiveTimer lastPingTimestamp={settings.lastPingTimestamp} />

            <Tooltip id="home_swipe" message="Swipe left if you're NOT safe to send an emergency alert" position="below">
              <View style={styles.swipeHint}>
                <Ionicons name="arrow-back" size={12} color={Colors.alert} />
                <Text style={styles.swipeHintText}>Swipe left for NOT SAFE alert</Text>
              </View>
            </Tooltip>

            <View style={styles.pingSection}>
              <Tooltip id="home_ping" message="Tap to send your daily safety ping" position="above">
                <PingButton
                  onPress={handlePing}
                  isPinged={todayPinged}
                  isAnimating={isAnimating}
                />
              </Tooltip>
              <Text style={styles.pingLabel}>
                {todayPinged ? "PING SENT" : "TAP TO PING"}
              </Text>
              {settings.lastPingTimestamp ? (
                <View style={styles.lastPingRow}>
                  <Text style={styles.lastPing}>
                    Last: {formatTimestamp(settings.lastPingTimestamp)}
                  </Text>
                  <Text style={styles.lastPingFull}>
                    {formatFullTimestamp(settings.lastPingTimestamp)}
                  </Text>
                </View>
              ) : null}
            </View>

            {contacts.length > 0 ? (
              <Card title="Family Circle">
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.contactsRow}
                >
                  {contacts.map((c) => (
                    <ContactAvatar
                      key={c.id}
                      initials={c.initials}
                      color={c.color}
                      name={c.name}
                      size={44}
                    />
                  ))}
                </ScrollView>
                {todayPinged && (
                  <View style={styles.notifiedRow}>
                    <Ionicons name="checkmark-circle" size={14} color={Colors.safe} />
                    <Text style={styles.notifiedText}>
                      {contacts.length} contact{contacts.length !== 1 ? "s" : ""} notified
                    </Text>
                  </View>
                )}
              </Card>
            ) : (
              <Card title="Family Circle">
                <View style={styles.emptyContacts}>
                  <Ionicons name="people-outline" size={32} color={Colors.textMuted} />
                  <Text style={styles.emptyText}>Add contacts in the Circle tab</Text>
                </View>
              </Card>
            )}

            {recentPings.length > 0 ? (
              <Card title="Recent Activity">
                {recentPings.map((p) => (
                  <PingHistoryItem
                    key={p.id}
                    timestamp={p.timestamp}
                    status={p.status}
                    latitude={p.latitude}
                    longitude={p.longitude}
                    txSignature={p.txSignature}
                  />
                ))}
              </Card>
            ) : null}

            <View style={styles.statsRow}>
              <View style={[styles.statCard, styles.statCardGlow]}>
                <Text style={styles.statValue}>{settings.totalPings}</Text>
                <Text style={styles.statLabel}>Total Pings</Text>
              </View>
              <View style={styles.statCard}>
                <Text style={[styles.statValue, { color: Colors.sickYellow }]}>
                  {settings.longestStreak}
                </Text>
                <Text style={styles.statLabel}>Best Streak</Text>
              </View>
              <View style={styles.statCard}>
                <Text style={[styles.statValue, { color: Colors.neonGreen }]}>
                  {contacts.length}
                </Text>
                <Text style={styles.statLabel}>Contacts</Text>
              </View>
            </View>
          </ScrollView>
        </RNAnimated.View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.deepBlack,
  },
  swipeContainer: {
    flex: 1,
    position: "relative",
  },
  mainContent: {
    flex: 1,
    backgroundColor: Colors.deepBlack,
  },
  unsafeReveal: {
    position: "absolute",
    right: 0,
    top: 0,
    bottom: 0,
    width: 160,
    backgroundColor: "#1A0000",
    justifyContent: "center",
    alignItems: "center",
    borderLeftWidth: 2,
    borderLeftColor: Colors.alert + "30",
  },
  unsafeContent: {
    alignItems: "center",
    gap: 12,
  },
  unsafeLabel: {
    fontSize: 13,
    fontFamily: "SpaceMono_700Bold",
    color: Colors.alert,
    letterSpacing: 2,
  },
  unsafeBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: Colors.alert,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 10,
  },
  unsafeBtnText: {
    fontSize: 13,
    fontFamily: "SpaceMono_700Bold",
    color: "#FFF",
  },
  swipeHint: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 4,
  },
  swipeHintText: {
    fontSize: 10,
    fontFamily: "SpaceMono_400Regular",
    color: Colors.alert + "80",
    letterSpacing: 0.5,
  },
  scroll: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 20,
    gap: 16,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },
  greeting: {
    fontSize: 28,
    fontFamily: "SpaceMono_700Bold",
    color: Colors.textPrimary,
    marginBottom: 6,
  },
  statusRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  streakBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: Colors.cardDark,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: Colors.yellowGlow,
  },
  streakText: {
    fontSize: 16,
    fontFamily: "SpaceMono_700Bold",
    color: Colors.sickYellow,
  },
  pingSection: {
    alignItems: "center",
    paddingVertical: 12,
    gap: 12,
  },
  pingLabel: {
    fontSize: 16,
    fontFamily: "SpaceMono_700Bold",
    color: Colors.textPrimary,
    letterSpacing: 3,
  },
  lastPingRow: {
    alignItems: "center",
    gap: 2,
  },
  lastPing: {
    fontSize: 12,
    fontFamily: "SpaceMono_400Regular",
    color: Colors.textMuted,
  },
  lastPingFull: {
    fontSize: 10,
    fontFamily: "SpaceMono_400Regular",
    color: Colors.textMuted + "80",
  },
  contactsRow: {
    flexDirection: "row",
    gap: 12,
    paddingVertical: 4,
  },
  notifiedRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: Colors.borderDark,
  },
  notifiedText: {
    fontSize: 12,
    fontFamily: "SpaceMono_400Regular",
    color: Colors.safe,
  },
  emptyContacts: {
    alignItems: "center",
    paddingVertical: 16,
    gap: 8,
  },
  emptyText: {
    fontSize: 13,
    fontFamily: "SpaceMono_400Regular",
    color: Colors.textMuted,
    textAlign: "center",
  },
  statsRow: {
    flexDirection: "row",
    gap: 10,
  },
  statCard: {
    flex: 1,
    backgroundColor: Colors.cardDark,
    borderRadius: 12,
    padding: 14,
    alignItems: "center",
    gap: 4,
    borderWidth: 1,
    borderColor: Colors.borderDark,
  },
  statCardGlow: {
    borderColor: Colors.borderGlow,
  },
  statValue: {
    fontSize: 22,
    fontFamily: "SpaceMono_700Bold",
    color: Colors.textPrimary,
  },
  statLabel: {
    fontSize: 10,
    fontFamily: "SpaceMono_400Regular",
    color: Colors.textMuted,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  signingOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.75)",
    justifyContent: "center",
    alignItems: "center",
  },
  signingCard: {
    backgroundColor: Colors.cardDark,
    borderRadius: 20,
    padding: 32,
    alignItems: "center",
    gap: 14,
    borderWidth: 1,
    borderColor: Colors.neonGreen + "40",
    minWidth: 240,
  },
  signingTitle: {
    fontSize: 17,
    fontFamily: "SpaceMono_700Bold",
    color: Colors.neonGreen,
  },
  signingDesc: {
    fontSize: 12,
    fontFamily: "SpaceMono_400Regular",
    color: Colors.textMuted,
    textAlign: "center",
    lineHeight: 18,
  },
  txToast: {
    position: "absolute",
    bottom: 100,
    alignSelf: "center",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: Colors.cardDark,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: Colors.neonGreen + "60",
    zIndex: 999,
  },
  txToastText: {
    fontSize: 12,
    fontFamily: "SpaceMono_700Bold",
    color: Colors.neonGreen,
  },
});
