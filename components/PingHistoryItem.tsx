import React, { useState } from "react";
import { StyleSheet, View, Text, Pressable, Linking } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import Colors from "@/constants/colors";
import { formatTimestamp, formatFullTimestamp } from "@/lib/storage";
import { getExplorerUrl, shortenSignature } from "@/lib/solana";
import LocationViewer from "./LocationViewer";

interface PingHistoryItemProps {
  timestamp: number;
  status: "safe" | "missed" | "unsafe";
  latitude?: number;
  longitude?: number;
  /** Solana transaction signature — shows "✓ On-chain" badge when present */
  txSignature?: string;
}

export default function PingHistoryItem({
  timestamp,
  status,
  latitude,
  longitude,
  txSignature,
}: PingHistoryItemProps) {
  const [showLocation, setShowLocation] = useState(false);

  const color = status === "safe" ? Colors.safe : Colors.alert;
  const icon =
    status === "safe"
      ? ("shield-checkmark" as const)
      : status === "unsafe"
      ? ("warning" as const)
      : ("alert-circle" as const);
  const label =
    status === "safe"
      ? "Safety Ping"
      : status === "unsafe"
      ? "NOT SAFE Alert"
      : "Missed Check-in";

  const hasLocation = latitude !== undefined && longitude !== undefined;

  const openExplorer = () => {
    if (!txSignature) return;
    Linking.openURL(getExplorerUrl(txSignature)).catch(() => {});
  };

  return (
    <>
      <View style={styles.container}>
        <View style={[styles.iconWrap, { backgroundColor: color + "15" }]}>
          <Ionicons name={icon} size={20} color={color} />
        </View>
        <View style={styles.info}>
          <View style={styles.labelRow}>
            <Text style={[styles.label, status === "unsafe" && { color: Colors.alert }]}>
              {label}
            </Text>
            {txSignature && (
              <Pressable onPress={openExplorer} hitSlop={6} style={styles.onChainBadge}>
                <Ionicons name="checkmark-circle" size={11} color={Colors.neonGreen} />
                <Text style={styles.onChainText}>On-chain</Text>
              </Pressable>
            )}
          </View>
          <Text style={styles.time}>{formatTimestamp(timestamp)}</Text>
          <Text style={styles.fullTime}>{formatFullTimestamp(timestamp)}</Text>
          {txSignature && (
            <Pressable onPress={openExplorer} hitSlop={4}>
              <Text style={styles.sigText}>{shortenSignature(txSignature)}</Text>
            </Pressable>
          )}
        </View>
        {hasLocation ? (
          <Pressable
            onPress={() => setShowLocation(true)}
            hitSlop={8}
            style={({ pressed }) => [
              styles.locationBtn,
              { opacity: pressed ? 0.7 : 1 },
            ]}
          >
            <Ionicons name="location" size={16} color={Colors.neonGreen} />
          </Pressable>
        ) : (
          <View style={[styles.statusDot, { backgroundColor: color }]} />
        )}
      </View>

      {hasLocation && (
        <LocationViewer
          visible={showLocation}
          onClose={() => setShowLocation(false)}
          latitude={latitude!}
          longitude={longitude!}
          timestamp={timestamp}
          status={status}
        />
      )}
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
    paddingHorizontal: 16,
    gap: 12,
  },
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  info: {
    flex: 1,
    gap: 1,
  },
  labelRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  label: {
    fontSize: 14,
    fontFamily: "SpaceMono_700Bold",
    color: Colors.textPrimary,
  },
  onChainBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    backgroundColor: Colors.neonGreen + "18",
    borderRadius: 6,
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderWidth: 1,
    borderColor: Colors.neonGreen + "50",
  },
  onChainText: {
    fontSize: 9,
    fontFamily: "SpaceMono_700Bold",
    color: Colors.neonGreen,
    letterSpacing: 0.3,
  },
  time: {
    fontSize: 12,
    fontFamily: "SpaceMono_400Regular",
    color: Colors.textSecondary,
  },
  fullTime: {
    fontSize: 10,
    fontFamily: "SpaceMono_400Regular",
    color: Colors.textMuted,
  },
  sigText: {
    fontSize: 9,
    fontFamily: "SpaceMono_400Regular",
    color: Colors.neonGreen,
    marginTop: 1,
    textDecorationLine: "underline",
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  locationBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: Colors.safeGlow,
    alignItems: "center",
    justifyContent: "center",
  },
});
