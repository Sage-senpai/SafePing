import React from "react";
import {
  StyleSheet,
  View,
  Text,
  Pressable,
  Modal,
  Platform,
  Linking,
  Alert,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import Colors from "@/constants/colors";

interface LocationViewerProps {
  visible: boolean;
  onClose: () => void;
  latitude: number;
  longitude: number;
  timestamp?: number;
  status?: "safe" | "unsafe" | "missed";
}

export default function LocationViewer({
  visible,
  onClose,
  latitude,
  longitude,
  timestamp,
  status = "safe",
}: LocationViewerProps) {
  const insets = useSafeAreaInsets();

  const openInMaps = () => {
    const label = `SafePing Location`;
    const url = Platform.select({
      ios: `maps:?q=${label}&ll=${latitude},${longitude}`,
      android: `geo:${latitude},${longitude}?q=${latitude},${longitude}(${label})`,
      default: `https://www.google.com/maps?q=${latitude},${longitude}`,
    });

    if (url) {
      Linking.openURL(url).catch(() => {
        Linking.openURL(
          `https://www.google.com/maps?q=${latitude},${longitude}`
        ).catch(() => {
          Alert.alert("Error", "Unable to open maps application.");
        });
      });
    }
  };

  const statusColor = status === "unsafe" ? Colors.alert : Colors.neonGreen;
  const statusLabel = status === "unsafe" ? "NOT SAFE ALERT" : "Safety Ping";

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={onClose}
    >
      <Pressable style={styles.overlay} onPress={onClose}>
        <Pressable
          style={[styles.sheet, { paddingBottom: insets.bottom + 20 }]}
          onPress={(e) => e.stopPropagation()}
        >
          <View style={styles.handle} />

          <View style={styles.headerRow}>
            <View style={[styles.statusIcon, { backgroundColor: statusColor + "20" }]}>
              <Ionicons
                name={status === "unsafe" ? "warning" : "shield-checkmark"}
                size={24}
                color={statusColor}
              />
            </View>
            <View style={styles.headerInfo}>
              <Text style={[styles.statusLabel, { color: statusColor }]}>
                {statusLabel}
              </Text>
              {timestamp && (
                <Text style={styles.timeText}>
                  {new Date(timestamp).toLocaleDateString([], {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  })}{" "}
                  at{" "}
                  {new Date(timestamp).toLocaleTimeString([], {
                    hour: "numeric",
                    minute: "2-digit",
                  })}
                </Text>
              )}
            </View>
          </View>

          <View style={styles.coordsCard}>
            <View style={styles.coordRow}>
              <Text style={styles.coordLabel}>Latitude</Text>
              <Text style={styles.coordValue}>{latitude.toFixed(6)}</Text>
            </View>
            <View style={[styles.coordRow, { borderTopWidth: 1, borderTopColor: Colors.borderDark }]}>
              <Text style={styles.coordLabel}>Longitude</Text>
              <Text style={styles.coordValue}>{longitude.toFixed(6)}</Text>
            </View>
          </View>

          <Pressable
            onPress={openInMaps}
            style={({ pressed }) => [
              styles.mapBtn,
              { opacity: pressed ? 0.8 : 1 },
            ]}
          >
            <Ionicons name="map" size={20} color={Colors.deepBlack} />
            <Text style={styles.mapBtnText}>Open in Maps</Text>
          </Pressable>

          <Pressable
            onPress={onClose}
            style={({ pressed }) => [
              styles.closeBtn,
              { opacity: pressed ? 0.7 : 1 },
            ]}
          >
            <Text style={styles.closeBtnText}>Close</Text>
          </Pressable>
        </Pressable>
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
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    marginBottom: 20,
  },
  statusIcon: {
    width: 48,
    height: 48,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  headerInfo: {
    flex: 1,
    gap: 2,
  },
  statusLabel: {
    fontSize: 16,
    fontFamily: "SpaceMono_700Bold",
  },
  timeText: {
    fontSize: 12,
    fontFamily: "SpaceMono_400Regular",
    color: Colors.textMuted,
  },
  coordsCard: {
    backgroundColor: Colors.surfaceDark,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.borderDark,
    marginBottom: 16,
    overflow: "hidden",
  },
  coordRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  coordLabel: {
    fontSize: 13,
    fontFamily: "SpaceMono_400Regular",
    color: Colors.textMuted,
  },
  coordValue: {
    fontSize: 14,
    fontFamily: "SpaceMono_700Bold",
    color: Colors.neonGreen,
  },
  mapBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: Colors.neonGreen,
    paddingVertical: 14,
    borderRadius: 12,
    marginBottom: 10,
  },
  mapBtnText: {
    fontSize: 15,
    fontFamily: "SpaceMono_700Bold",
    color: Colors.deepBlack,
  },
  closeBtn: {
    alignItems: "center",
    paddingVertical: 12,
    marginBottom: 8,
  },
  closeBtnText: {
    fontSize: 14,
    fontFamily: "SpaceMono_400Regular",
    color: Colors.textMuted,
  },
});
