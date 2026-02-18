import React, { useState, useEffect, useRef } from "react";
import { StyleSheet, View, Text } from "react-native";
import Colors from "@/constants/colors";
import { formatElapsedTime } from "@/lib/storage";

interface LiveTimerProps {
  lastPingTimestamp: number | null;
}

export default function LiveTimer({ lastPingTimestamp }: LiveTimerProps) {
  const [elapsed, setElapsed] = useState(0);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (!lastPingTimestamp) {
      setElapsed(0);
      return;
    }

    const update = () => {
      setElapsed(Date.now() - lastPingTimestamp);
    };
    update();

    intervalRef.current = setInterval(update, 1000);
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [lastPingTimestamp]);

  if (!lastPingTimestamp) {
    return (
      <View style={styles.container}>
        <Text style={styles.label}>SINCE LAST PING</Text>
        <Text style={styles.noData}>--:--</Text>
      </View>
    );
  }

  const hours = Math.floor(elapsed / 3600000);
  const isUrgent = hours >= 12;
  const isWarning = hours >= 6 && hours < 12;

  return (
    <View style={[styles.container, isUrgent && styles.urgentBorder, isWarning && styles.warningBorder]}>
      <Text style={styles.label}>SINCE LAST PING</Text>
      <Text
        style={[
          styles.timer,
          isUrgent && { color: Colors.alert },
          isWarning && { color: Colors.sickYellow },
        ]}
      >
        {formatElapsedTime(elapsed)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: Colors.cardDark,
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 16,
    alignItems: "center",
    gap: 2,
    borderWidth: 1,
    borderColor: Colors.borderDark,
  },
  urgentBorder: {
    borderColor: Colors.alert + "40",
  },
  warningBorder: {
    borderColor: Colors.sickYellow + "30",
  },
  label: {
    fontSize: 9,
    fontFamily: "SpaceMono_700Bold",
    color: Colors.textMuted,
    letterSpacing: 1.5,
  },
  timer: {
    fontSize: 18,
    fontFamily: "SpaceMono_700Bold",
    color: Colors.neonGreen,
    letterSpacing: 1,
  },
  noData: {
    fontSize: 18,
    fontFamily: "SpaceMono_700Bold",
    color: Colors.textMuted,
  },
});
