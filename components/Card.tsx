import React, { ReactNode } from "react";
import { StyleSheet, View, Text } from "react-native";
import Colors from "@/constants/colors";

interface CardProps {
  children: ReactNode;
  title?: string;
  rightAction?: ReactNode;
  style?: object;
  glow?: boolean;
}

export default function Card({ children, title, rightAction, style, glow }: CardProps) {
  return (
    <View
      style={[
        styles.card,
        glow && styles.glowBorder,
        style,
      ]}
    >
      {title ? (
        <View style={styles.header}>
          <Text style={styles.title}>{title}</Text>
          {rightAction}
        </View>
      ) : null}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.cardDark,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.borderDark,
  },
  glowBorder: {
    borderColor: Colors.borderGlow,
    shadowColor: Colors.neonGreen,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
    elevation: 3,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  title: {
    fontSize: 13,
    fontFamily: "SpaceMono_700Bold",
    color: Colors.textSecondary,
    textTransform: "uppercase",
    letterSpacing: 1.5,
  },
});
