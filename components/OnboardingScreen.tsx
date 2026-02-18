import React, { useState, useRef } from "react";
import {
  StyleSheet,
  View,
  Text,
  Pressable,
  TextInput,
  ScrollView,
  Dimensions,
  Platform,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import { Ionicons } from "@expo/vector-icons";
import Colors from "@/constants/colors";

const { width: SCREEN_WIDTH } = Dimensions.get("window");

interface OnboardingScreenProps {
  onComplete: (userName: string) => void;
}

const STEPS = [
  {
    icon: "shield-checkmark" as const,
    title: "Welcome to SafePing",
    description:
      "Your private safety beacon. Send daily check-ins to your family and loved ones so they know you're safe.",
  },
  {
    icon: "pulse" as const,
    title: "Daily Safety Pings",
    description:
      "Tap the ping button each day to let your circle know you're okay. Build streaks and stay connected. Swipe left on the home screen if you're NOT safe to send an emergency alert with your GPS location.",
  },
  {
    icon: "people" as const,
    title: "Your Safety Circle",
    description:
      "Add family members and friends by name, wallet address, or import from your phone contacts. They'll be notified every time you ping.",
  },
];

export default function OnboardingScreen({ onComplete }: OnboardingScreenProps) {
  const insets = useSafeAreaInsets();
  const scrollRef = useRef<ScrollView>(null);
  const [currentStep, setCurrentStep] = useState(0);
  const [userName, setUserName] = useState("");
  const isLastStep = currentStep === STEPS.length;

  const goToStep = (step: number) => {
    scrollRef.current?.scrollTo({ x: step * SCREEN_WIDTH, animated: true });
    setCurrentStep(step);
    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
  };

  const handleNext = () => {
    if (currentStep < STEPS.length) {
      goToStep(currentStep + 1);
    }
  };

  const handleComplete = () => {
    const name = userName.trim() || "User";
    if (Platform.OS !== "web") {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
    onComplete(name);
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top + 20, paddingBottom: insets.bottom + 20 }]}>
      <ScrollView
        ref={scrollRef}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        scrollEventThrottle={16}
        scrollEnabled={false}
        style={styles.scrollView}
      >
        {STEPS.map((step, index) => (
          <View key={index} style={[styles.page, { width: SCREEN_WIDTH }]}>
            <View style={styles.iconCircle}>
              <Ionicons name={step.icon} size={48} color={Colors.neonGreen} />
            </View>
            <Text style={styles.title}>{step.title}</Text>
            <Text style={styles.description}>{step.description}</Text>
          </View>
        ))}

        <View style={[styles.page, { width: SCREEN_WIDTH }]}>
          <View style={styles.iconCircle}>
            <Ionicons name="person" size={48} color={Colors.neonGreen} />
          </View>
          <Text style={styles.title}>What's your name?</Text>
          <Text style={styles.description}>
            This is how your contacts will see you when they receive your safety pings.
          </Text>
          <TextInput
            style={styles.nameInput}
            placeholder="Enter your name..."
            placeholderTextColor={Colors.textMuted}
            value={userName}
            onChangeText={setUserName}
            autoCapitalize="words"
            returnKeyType="done"
            onSubmitEditing={handleComplete}
          />
        </View>
      </ScrollView>

      <View style={styles.footer}>
        <View style={styles.dots}>
          {[...STEPS, null].map((_, i) => (
            <View
              key={i}
              style={[
                styles.dot,
                currentStep === i && styles.dotActive,
              ]}
            />
          ))}
        </View>

        {isLastStep ? (
          <Pressable
            onPress={handleComplete}
            style={({ pressed }) => [
              styles.nextBtn,
              styles.completeBtn,
              { opacity: pressed ? 0.8 : 1 },
            ]}
          >
            <Text style={styles.nextBtnText}>Get Started</Text>
            <Ionicons name="arrow-forward" size={18} color={Colors.deepBlack} />
          </Pressable>
        ) : (
          <View style={styles.btnRow}>
            {currentStep > 0 && (
              <Pressable
                onPress={() => goToStep(currentStep - 1)}
                style={({ pressed }) => [styles.backBtn, { opacity: pressed ? 0.7 : 1 }]}
              >
                <Ionicons name="arrow-back" size={18} color={Colors.textSecondary} />
              </Pressable>
            )}
            <Pressable
              onPress={handleNext}
              style={({ pressed }) => [
                styles.nextBtn,
                { opacity: pressed ? 0.8 : 1 },
              ]}
            >
              <Text style={styles.nextBtnText}>Next</Text>
              <Ionicons name="arrow-forward" size={18} color={Colors.deepBlack} />
            </Pressable>
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.deepBlack,
  },
  scrollView: {
    flex: 1,
  },
  page: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 40,
    gap: 16,
  },
  iconCircle: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: Colors.safeGlow,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
    borderWidth: 2,
    borderColor: Colors.borderGlow,
  },
  title: {
    fontSize: 24,
    fontFamily: "SpaceMono_700Bold",
    color: Colors.textPrimary,
    textAlign: "center",
  },
  description: {
    fontSize: 14,
    fontFamily: "SpaceMono_400Regular",
    color: Colors.textSecondary,
    textAlign: "center",
    lineHeight: 22,
  },
  nameInput: {
    width: "100%",
    height: 50,
    backgroundColor: Colors.cardDark,
    borderRadius: 14,
    paddingHorizontal: 20,
    fontSize: 16,
    fontFamily: "SpaceMono_400Regular",
    color: Colors.textPrimary,
    borderWidth: 1,
    borderColor: Colors.borderGlow,
    textAlign: "center",
    marginTop: 8,
  },
  footer: {
    paddingHorizontal: 24,
    gap: 20,
    alignItems: "center",
  },
  dots: {
    flexDirection: "row",
    gap: 8,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.borderDark,
  },
  dotActive: {
    backgroundColor: Colors.neonGreen,
    width: 24,
  },
  btnRow: {
    flexDirection: "row",
    gap: 12,
    width: "100%",
  },
  backBtn: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: Colors.cardDark,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: Colors.borderDark,
  },
  nextBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    height: 48,
    backgroundColor: Colors.neonGreen,
    borderRadius: 14,
  },
  completeBtn: {
    width: "100%",
  },
  nextBtnText: {
    fontSize: 16,
    fontFamily: "SpaceMono_700Bold",
    color: Colors.deepBlack,
  },
});
