import React, { useEffect } from "react";
import { StyleSheet, View, Text } from "react-native";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  cancelAnimation,
} from "react-native-reanimated";
import Colors from "@/constants/colors";

interface StatusLEDProps {
  status: "safe" | "pending" | "alert";
  label?: string;
  size?: number;
}

export default function StatusLED({ status, label, size = 10 }: StatusLEDProps) {
  const glowOpacity = useSharedValue(0.3);

  const colorMap = {
    safe: Colors.safe,
    pending: Colors.pending,
    alert: Colors.alert,
  };

  const color = colorMap[status];

  useEffect(() => {
    if (status === "alert") {
      glowOpacity.value = withRepeat(
        withTiming(1, { duration: 600 }),
        -1,
        true
      );
    } else {
      glowOpacity.value = withTiming(status === "safe" ? 0.8 : 0.4, { duration: 300 });
    }
    return () => cancelAnimation(glowOpacity);
  }, [status]);

  const glowStyle = useAnimatedStyle(() => ({
    opacity: glowOpacity.value,
  }));

  return (
    <View style={styles.container}>
      <View style={styles.ledWrap}>
        <Animated.View
          style={[
            styles.glow,
            {
              backgroundColor: color,
              width: size * 2.5,
              height: size * 2.5,
              borderRadius: size * 1.25,
            },
            glowStyle,
          ]}
        />
        <View
          style={[
            styles.dot,
            {
              backgroundColor: color,
              width: size,
              height: size,
              borderRadius: size / 2,
            },
          ]}
        />
      </View>
      {label ? (
        <Text style={[styles.label, { color }]}>{label}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  ledWrap: {
    alignItems: "center",
    justifyContent: "center",
  },
  glow: {
    position: "absolute",
  },
  dot: {},
  label: {
    fontSize: 11,
    fontFamily: "SpaceMono_700Bold",
    textTransform: "uppercase",
    letterSpacing: 1,
  },
});
