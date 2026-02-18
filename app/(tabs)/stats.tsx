import React, { useState, useMemo } from "react";
import { StyleSheet, View, Text, ScrollView, Platform, Pressable } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import Colors from "@/constants/colors";
import { useSafePing } from "@/lib/safeping-context";
import Card from "@/components/Card";
import BarChart from "@/components/BarChart";
import { getWeeklyPings, getMonthlyPings } from "@/lib/storage";

const DAY_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const MONTH_LABELS_FULL = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

type Period = "weekly" | "monthly";

export default function StatsScreen() {
  const insets = useSafeAreaInsets();
  const { pings, settings } = useSafePing();
  const [period, setPeriod] = useState<Period>("weekly");
  const webTopInset = Platform.OS === "web" ? 67 : 0;

  const weeklyData = useMemo(() => getWeeklyPings(pings), [pings]);
  const monthlyData = useMemo(() => getMonthlyPings(pings), [pings]);

  const now = new Date();
  const dayLabels = useMemo(() => {
    const labels: string[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(d.getDate() - i);
      labels.push(DAY_LABELS[d.getDay() === 0 ? 6 : d.getDay() - 1]);
    }
    return labels;
  }, []);

  const monthLabels = useMemo(() => {
    const labels: string[] = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      labels.push(MONTH_LABELS_FULL[d.getMonth()]);
    }
    return labels;
  }, []);

  const chartData = period === "weekly" ? weeklyData : monthlyData;
  const chartLabels = period === "weekly" ? dayLabels : monthLabels;
  const totalInPeriod = chartData.reduce((a, b) => a + b, 0);

  const todayPings = pings.filter(p => {
    return new Date(p.timestamp).toDateString() === new Date().toDateString();
  }).length;

  const thisWeekPings = pings.filter(p => {
    const d = new Date(p.timestamp);
    const weekAgo = new Date();
    weekAgo.setDate(weekAgo.getDate() - 7);
    return d >= weekAgo;
  }).length;

  const reliabilityRate = settings.totalPings > 0
    ? Math.round((settings.streakCount / Math.max(settings.totalPings, 1)) * 100)
    : 0;

  return (
    <View style={styles.screen}>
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
        <Text style={styles.title}>Statistics</Text>

        <View style={styles.periodTabs}>
          <Pressable
            onPress={() => setPeriod("weekly")}
            style={[styles.periodTab, period === "weekly" && styles.periodTabActive]}
          >
            <Text style={[styles.periodText, period === "weekly" && styles.periodTextActive]}>
              Weekly
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setPeriod("monthly")}
            style={[styles.periodTab, period === "monthly" && styles.periodTabActive]}
          >
            <Text style={[styles.periodText, period === "monthly" && styles.periodTextActive]}>
              Monthly
            </Text>
          </Pressable>
        </View>

        <View style={styles.highlightRow}>
          <View style={styles.highlightCard}>
            <View style={[styles.highlightIcon, { backgroundColor: Colors.safeGlow }]}>
              <Ionicons name="pulse" size={20} color={Colors.neonGreen} />
            </View>
            <View>
              <Text style={styles.highlightLabel}>Streak</Text>
              <Text style={styles.highlightValue}>{settings.streakCount} days</Text>
            </View>
          </View>
          <View style={styles.highlightCard}>
            <View style={[styles.highlightIcon, { backgroundColor: Colors.yellowGlow }]}>
              <Ionicons name="trending-up" size={20} color={Colors.sickYellow} />
            </View>
            <View>
              <Text style={styles.highlightLabel}>This Week</Text>
              <Text style={[styles.highlightValue, { color: Colors.sickYellow }]}>
                {thisWeekPings} pings
              </Text>
            </View>
          </View>
        </View>

        <Card title="Overview" glow>
          <View style={styles.overviewTop}>
            <View>
              <Text style={styles.overviewLabel}>Total Pings</Text>
              <Text style={styles.overviewBig}>{settings.totalPings}</Text>
            </View>
            <View style={styles.overviewRight}>
              <View style={styles.overviewStat}>
                <View style={[styles.legendDot, { backgroundColor: Colors.neonGreen }]} />
                <Text style={styles.overviewSmallLabel}>Safe Pings</Text>
              </View>
              <View style={styles.overviewStat}>
                <View style={[styles.legendDot, { backgroundColor: Colors.sickYellow }]} />
                <Text style={styles.overviewSmallLabel}>Current Streak</Text>
              </View>
            </View>
          </View>

          <View style={styles.chartWrap}>
            <BarChart
              data={chartData}
              labels={chartLabels}
              height={140}
              barColor={Colors.neonGreen}
            />
          </View>
        </Card>

        <View style={styles.metricsGrid}>
          <Card style={styles.metricCard}>
            <Text style={styles.metricValue}>{todayPings}</Text>
            <Text style={styles.metricLabel}>Today</Text>
          </Card>
          <Card style={styles.metricCard}>
            <Text style={[styles.metricValue, { color: Colors.sickYellow }]}>
              {settings.longestStreak}
            </Text>
            <Text style={styles.metricLabel}>Best Streak</Text>
          </Card>
          <Card style={styles.metricCard}>
            <Text style={[styles.metricValue, { color: Colors.neonGreen }]}>
              {totalInPeriod}
            </Text>
            <Text style={styles.metricLabel}>{period === "weekly" ? "This Week" : "6 Months"}</Text>
          </Card>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.deepBlack,
  },
  scroll: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 20,
    gap: 16,
  },
  title: {
    fontSize: 28,
    fontFamily: "SpaceMono_700Bold",
    color: Colors.textPrimary,
  },
  periodTabs: {
    flexDirection: "row",
    backgroundColor: Colors.cardDark,
    borderRadius: 12,
    padding: 3,
    borderWidth: 1,
    borderColor: Colors.borderDark,
  },
  periodTab: {
    flex: 1,
    paddingVertical: 10,
    alignItems: "center",
    borderRadius: 10,
  },
  periodTabActive: {
    backgroundColor: Colors.neonGreen,
  },
  periodText: {
    fontSize: 13,
    fontFamily: "SpaceMono_700Bold",
    color: Colors.textMuted,
    letterSpacing: 0.5,
  },
  periodTextActive: {
    color: Colors.deepBlack,
  },
  highlightRow: {
    flexDirection: "row",
    gap: 10,
  },
  highlightCard: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: Colors.cardDark,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: Colors.borderDark,
  },
  highlightIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  highlightLabel: {
    fontSize: 11,
    fontFamily: "SpaceMono_400Regular",
    color: Colors.textMuted,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  highlightValue: {
    fontSize: 16,
    fontFamily: "SpaceMono_700Bold",
    color: Colors.neonGreen,
  },
  overviewTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 16,
  },
  overviewLabel: {
    fontSize: 12,
    fontFamily: "SpaceMono_400Regular",
    color: Colors.textMuted,
  },
  overviewBig: {
    fontSize: 32,
    fontFamily: "SpaceMono_700Bold",
    color: Colors.textPrimary,
  },
  overviewRight: {
    gap: 6,
  },
  overviewStat: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  overviewSmallLabel: {
    fontSize: 11,
    fontFamily: "SpaceMono_400Regular",
    color: Colors.textSecondary,
  },
  chartWrap: {
    marginTop: 4,
  },
  metricsGrid: {
    flexDirection: "row",
    gap: 10,
  },
  metricCard: {
    flex: 1,
    alignItems: "center" as const,
    gap: 4,
  },
  metricValue: {
    fontSize: 24,
    fontFamily: "SpaceMono_700Bold",
    color: Colors.textPrimary,
  },
  metricLabel: {
    fontSize: 10,
    fontFamily: "SpaceMono_400Regular",
    color: Colors.textMuted,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
});
