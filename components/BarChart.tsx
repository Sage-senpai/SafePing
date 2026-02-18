import React from "react";
import { StyleSheet, View, Text } from "react-native";
import Colors from "@/constants/colors";

interface BarChartProps {
  data: number[];
  labels: string[];
  height?: number;
  barColor?: string;
}

export default function BarChart({
  data,
  labels,
  height = 120,
  barColor = Colors.neonGreen,
}: BarChartProps) {
  const max = Math.max(...data, 1);

  return (
    <View style={[styles.container, { height: height + 24 }]}>
      <View style={[styles.bars, { height }]}>
        {data.map((value, index) => {
          const barHeight = (value / max) * height * 0.85;
          return (
            <View key={index} style={styles.barColumn}>
              <View style={[styles.barTrack, { height }]}>
                <View
                  style={[
                    styles.bar,
                    {
                      height: Math.max(barHeight, 4),
                      backgroundColor: value > 0 ? barColor : Colors.borderDark,
                    },
                  ]}
                />
              </View>
              <Text style={styles.label}>{labels[index]}</Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: "100%" as const,
  },
  bars: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    gap: 8,
  },
  barColumn: {
    flex: 1,
    alignItems: "center",
    gap: 6,
  },
  barTrack: {
    width: "100%" as const,
    justifyContent: "flex-end",
    alignItems: "center",
  },
  bar: {
    width: "70%" as const,
    borderRadius: 4,
    minHeight: 4,
  },
  label: {
    fontSize: 10,
    fontFamily: "SpaceMono_400Regular",
    color: Colors.textMuted,
    textTransform: "uppercase",
  },
});
