import React, { useState, useEffect } from "react";
import { StyleSheet, View, Text, Pressable } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Ionicons } from "@expo/vector-icons";
import Colors from "@/constants/colors";

const TOOLTIPS_KEY = "safeping_tooltips_seen";

interface TooltipProps {
  id: string;
  message: string;
  position?: "above" | "below";
  children: React.ReactNode;
}

async function hasSeenTooltip(id: string): Promise<boolean> {
  try {
    const data = await AsyncStorage.getItem(TOOLTIPS_KEY);
    const seen = data ? JSON.parse(data) : {};
    return !!seen[id];
  } catch {
    return false;
  }
}

async function markTooltipSeen(id: string): Promise<void> {
  try {
    const data = await AsyncStorage.getItem(TOOLTIPS_KEY);
    const seen = data ? JSON.parse(data) : {};
    seen[id] = true;
    await AsyncStorage.setItem(TOOLTIPS_KEY, JSON.stringify(seen));
  } catch {}
}

export default function Tooltip({ id, message, position = "above", children }: TooltipProps) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    hasSeenTooltip(id).then((seen) => {
      if (!seen) {
        const timer = setTimeout(() => setVisible(true), 800);
        return () => clearTimeout(timer);
      }
    });
  }, [id]);

  const dismiss = () => {
    setVisible(false);
    markTooltipSeen(id);
  };

  return (
    <View>
      {visible && position === "above" && (
        <Pressable onPress={dismiss} style={styles.tooltipContainer}>
          <View style={styles.tooltip}>
            <Ionicons name="information-circle" size={16} color={Colors.neonGreen} />
            <Text style={styles.tooltipText}>{message}</Text>
            <Ionicons name="close" size={14} color={Colors.textMuted} />
          </View>
          <View style={styles.arrowDown} />
        </Pressable>
      )}
      {children}
      {visible && position === "below" && (
        <Pressable onPress={dismiss} style={styles.tooltipContainer}>
          <View style={styles.arrowUp} />
          <View style={styles.tooltip}>
            <Ionicons name="information-circle" size={16} color={Colors.neonGreen} />
            <Text style={styles.tooltipText}>{message}</Text>
            <Ionicons name="close" size={14} color={Colors.textMuted} />
          </View>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  tooltipContainer: {
    alignItems: "center",
    zIndex: 100,
  },
  tooltip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: Colors.cardMedium,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.borderGlow,
    maxWidth: 300,
  },
  tooltipText: {
    flex: 1,
    fontSize: 12,
    fontFamily: "SpaceMono_400Regular",
    color: Colors.textPrimary,
    lineHeight: 18,
  },
  arrowDown: {
    width: 0,
    height: 0,
    borderLeftWidth: 8,
    borderRightWidth: 8,
    borderTopWidth: 8,
    borderLeftColor: "transparent",
    borderRightColor: "transparent",
    borderTopColor: Colors.cardMedium,
  },
  arrowUp: {
    width: 0,
    height: 0,
    borderLeftWidth: 8,
    borderRightWidth: 8,
    borderBottomWidth: 8,
    borderLeftColor: "transparent",
    borderRightColor: "transparent",
    borderBottomColor: Colors.cardMedium,
  },
});
