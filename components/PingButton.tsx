import React, { useEffect } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  withSequence,
  withSpring,
  Easing,
  cancelAnimation,
  withDelay,
} from "react-native-reanimated";
import Colors from "@/constants/colors";

interface PingButtonProps {
  onPress: () => void;
  isPinged: boolean;
  isAnimating: boolean;
}

function PulseRing({ delay, size }: { delay: number; size: number }) {
  const scale = useSharedValue(0.8);
  const opacity = useSharedValue(0.4);

  useEffect(() => {
    scale.value = withDelay(
      delay,
      withRepeat(
        withTiming(1.6, { duration: 2000, easing: Easing.out(Easing.ease) }),
        -1,
        false
      )
    );
    opacity.value = withDelay(
      delay,
      withRepeat(
        withTiming(0, { duration: 2000, easing: Easing.out(Easing.ease) }),
        -1,
        false
      )
    );
    return () => {
      cancelAnimation(scale);
      cancelAnimation(opacity);
    };
  }, []);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
    opacity: opacity.value,
  }));

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        {
          position: "absolute",
          width: size,
          height: size,
          borderRadius: size / 2,
          borderWidth: 2,
          borderColor: Colors.neonGreen,
        },
        animStyle,
      ]}
    />
  );
}

export default function PingButton({ onPress, isPinged, isAnimating }: PingButtonProps) {
  const buttonScale = useSharedValue(1);
  const glowOpacity = useSharedValue(isPinged ? 0.6 : 0.2);

  useEffect(() => {
    if (isAnimating) {
      buttonScale.value = withSequence(
        withSpring(0.9, { damping: 10 }),
        withSpring(1.1, { damping: 8 }),
        withSpring(1, { damping: 12 })
      );
      glowOpacity.value = withSequence(
        withTiming(1, { duration: 200 }),
        withTiming(0.6, { duration: 600 })
      );
    }
  }, [isAnimating]);

  useEffect(() => {
    glowOpacity.value = withTiming(isPinged ? 0.6 : 0.2, { duration: 400 });
  }, [isPinged]);

  const buttonStyle = useAnimatedStyle(() => ({
    transform: [{ scale: buttonScale.value }],
  }));

  const glowStyle = useAnimatedStyle(() => ({
    opacity: glowOpacity.value,
  }));

  const mainColor = isPinged ? Colors.neonGreen : Colors.sickYellow;

  return (
    <View style={styles.container}>
      {!isPinged && (
        <>
          <PulseRing delay={0} size={200} />
          <PulseRing delay={700} size={200} />
          <PulseRing delay={1400} size={200} />
        </>
      )}

      <Animated.View pointerEvents="none" style={[styles.glowOuter, glowStyle, { backgroundColor: mainColor }]} />

      <Animated.View style={buttonStyle}>
        <Pressable
          onPress={onPress}
          testID="ping-button"
          style={({ pressed }) => [
            styles.button,
            {
              backgroundColor: mainColor,
              opacity: pressed ? 0.85 : 1,
              transform: [{ scale: pressed ? 0.95 : 1 }],
            },
          ]}
        >
          <View style={styles.innerRing}>
            <View style={[styles.centerDot, { backgroundColor: Colors.deepBlack }]} />
          </View>
        </Pressable>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: 200,
    height: 200,
    alignItems: "center",
    justifyContent: "center",
  },
  glowOuter: {
    position: "absolute",
    width: 180,
    height: 180,
    borderRadius: 90,
    opacity: 0.2,
  },
  button: {
    width: 140,
    height: 140,
    borderRadius: 70,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#00FF66",
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.5,
    shadowRadius: 20,
    elevation: 10,
  },
  innerRing: {
    width: 100,
    height: 100,
    borderRadius: 50,
    borderWidth: 3,
    borderColor: "rgba(0,0,0,0.2)",
    alignItems: "center",
    justifyContent: "center",
  },
  centerDot: {
    width: 24,
    height: 24,
    borderRadius: 12,
  },
});
