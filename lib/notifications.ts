import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export async function requestNotificationPermission(): Promise<boolean> {
  if (Platform.OS === "web") return false;

  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;

  if (existingStatus !== "granted") {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }

  return finalStatus === "granted";
}

export async function sendPingReceivedNotification(senderName: string, isSafe: boolean) {
  if (Platform.OS === "web") return;

  await Notifications.scheduleNotificationAsync({
    content: {
      title: isSafe ? "Safety Ping Received" : "ALERT: Not Safe Ping",
      body: isSafe
        ? `${senderName} has checked in safely.`
        : `${senderName} sent a NOT SAFE alert! Check on them immediately.`,
      sound: true,
      priority: isSafe
        ? Notifications.AndroidNotificationPriority.DEFAULT
        : Notifications.AndroidNotificationPriority.MAX,
      data: { type: isSafe ? "safe_ping" : "unsafe_ping" },
    },
    trigger: null,
  });
}

export async function sendMissedPingNotification(userName: string) {
  if (Platform.OS === "web") return;

  await Notifications.scheduleNotificationAsync({
    content: {
      title: "Missed Check-In Alert",
      body: `${userName} has missed their daily safety check-in. Please check on them.`,
      sound: true,
      priority: Notifications.AndroidNotificationPriority.HIGH,
      data: { type: "missed_ping" },
    },
    trigger: null,
  });
}

export async function sendSelfReminderNotification() {
  if (Platform.OS === "web") return;

  await Notifications.scheduleNotificationAsync({
    content: {
      title: "SafePing Reminder",
      body: "Your check-in window is open. Tap to send your safety ping.",
      sound: true,
      data: { type: "reminder" },
    },
    trigger: null,
  });
}
